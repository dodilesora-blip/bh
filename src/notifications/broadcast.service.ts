import { randomUUID } from 'crypto';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { EmailService } from '../email/email.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { AdminAudienceDto, AdminNotifChannel, AdminNotifTarget, AdminSendNotificationDto } from './dto/admin-send-notification.dto';
import { NotificationsGateway } from './notifications.gateway';
import { PushNotificationsService } from './push-notifications.service';
import { Broadcast, BroadcastDocument } from './schemas/broadcast.schema';
import { Notification, NotificationDocument, NotificationType } from './schemas/notification.schema';

const LOCK_MS = 3 * 60_000;
const MIN = 60_000;
/** The same message sent again this soon is a second press, not a second message */
const SAME_MS = 30 * MIN;
/** After this long, a message that is still waiting is old news */
const GIVE_UP_MS = 3 * 24 * 60 * MIN;
/** Emails held back by the provider's daily limit get longer: a part goes out each day */
const GIVE_UP_EMAIL_MS = 14 * 24 * 60 * MIN;
const MAX_TRIES = 12;

/** Real addresses only: made-up test ones bounce, which gets the good ones sent to spam */
export const REAL_EMAIL = [
  { email: { $regex: /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i } },
  { email: { $not: /@(example\.(com|org|net)|[^@]*\.(test|invalid|example|local|localhost))$/i } },
];

class Stopped extends Error {}
class Later extends Error {
  constructor(readonly why: string, readonly ms: number) { super(why); }
}

@Injectable()
export class BroadcastService {
  private readonly logger = new Logger(BroadcastService.name);
  /** Pauses between groups; tests make them short */
  pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  private running = false;

  constructor(
    @InjectModel(Broadcast.name) private broadcasts: Model<BroadcastDocument>,
    @InjectModel(User.name) private users: Model<UserDocument>,
    @InjectModel(Notification.name) private notifications: Model<NotificationDocument>,
    private gateway: NotificationsGateway,
    private push: PushNotificationsService,
    private email: EmailService,
    private config: ConfigService,
  ) {}

  private get site(): string {
    return this.config.get<string>('FRONTEND_URL', 'https://horohouse.com');
  }

  // ─── Who ───────────────────────────────────────────────────────────────────

  /** Everyone meant by it, without closed and suspended accounts */
  private who(b: { target: string; role?: string; userIds?: (string | Types.ObjectId)[] }): Record<string, any> {
    const open = { isActive: { $ne: false }, deletedAt: null };
    if (b.target === AdminNotifTarget.ALL) return open;
    if (b.target === AdminNotifTarget.ROLE) {
      if (!b.role) throw new BadRequestException('Role is required when target is "role"');
      return { ...open, role: b.role };
    }
    const ids = (b.userIds ?? []).filter((i) => Types.ObjectId.isValid(String(i))).map((i) => new Types.ObjectId(String(i)));
    if (!ids.length) throw new BadRequestException('userIds required when target is "users"');
    return { ...open, _id: { $in: ids } };
  }

  private withPhone(who: Record<string, any>) {
    return { ...who, 'pushTokens.0': { $exists: true }, pushNotifications: { $ne: false } };
  }

  private withEmail(who: Record<string, any>) {
    return { ...who, emailNotifications: { $ne: false }, $and: REAL_EMAIL };
  }

  /** How many people, phones and email addresses a message would reach */
  async audience(dto: AdminAudienceDto): Promise<{ people: number; phones: number; emails: number }> {
    const who = this.who(dto);
    const [people, emails, tokens] = await Promise.all([
      this.users.countDocuments(who),
      this.users.countDocuments(this.withEmail(who)),
      this.users.distinct('pushTokens.token', this.withPhone(who)),
    ]);
    return { people, phones: tokens.length, emails };
  }

  // ─── From the admin page ───────────────────────────────────────────────────

  /** Takes the message and answers at once; it goes out in the background */
  async start(adminId: string, dto: AdminSendNotificationDto) {
    const channel = dto.channel ?? AdminNotifChannel.PUSH;
    const link = dto.link || undefined;
    const userIds = dto.target === AdminNotifTarget.USERS ? (dto.userIds ?? []).filter((i) => Types.ObjectId.isValid(i)).map((i) => new Types.ObjectId(i)) : undefined;
    const twin = await this.broadcasts.findOne(dto.requestId
      ? { requestId: dto.requestId }
      : { title: dto.title, message: dto.message, target: dto.target, role: dto.role ?? null, channel, site: this.site, status: { $in: ['sending', 'waiting', 'done'] }, createdAt: { $gt: new Date(Date.now() - SAME_MS) }, ...(userIds && { userIds }) },
    ).lean();
    if (twin) return this.view(twin, true);

    const reach = await this.audience(dto);
    const usesPhone = channel !== AdminNotifChannel.EMAIL;
    const usesEmail = channel !== AdminNotifChannel.PUSH;
    let made: BroadcastDocument;
    try {
      made = await this.broadcasts.create({
        requestId: dto.requestId, site: this.site, adminId: new Types.ObjectId(adminId),
        title: dto.title, message: dto.message, link, type: dto.type ?? NotificationType.SYSTEM, metadata: dto.metadata,
        target: dto.target, role: dto.role, userIds, channel,
        stage: usesPhone ? 'list' : 'email', lockedUntil: new Date(0),
        people: reach.people, phones: usesPhone ? reach.phones : 0, emails: usesEmail ? reach.emails : 0,
      } as any);
    } catch (e: any) {
      // Two presses at the very same moment
      const same = e?.code === 11000 && dto.requestId ? await this.broadcasts.findOne({ requestId: dto.requestId }).lean() : null;
      if (same) return this.view(same, true);
      throw e;
    }
    this.logger.log(`Broadcast ${made._id}: ${reach.people} people, ${made.phones} phones, ${made.emails} emails`);
    setImmediate(() => void this.work());
    return this.view(made.toObject(), false);
  }

  async recent() {
    const rows = await this.broadcasts.find({}).sort({ createdAt: -1 }).limit(10).lean();
    return rows.map((r) => this.view(r));
  }

  async one(id: string) {
    const b = Types.ObjectId.isValid(id) ? await this.broadcasts.findById(id).lean() : null;
    if (!b) throw new NotFoundException('Message not found');
    return this.view(b);
  }

  /** What has gone out has gone out; the rest won't */
  async stop(id: string) {
    if (Types.ObjectId.isValid(id)) await this.broadcasts.updateOne({ _id: id, status: { $in: ['sending', 'waiting'] } }, { $set: { status: 'stopped', endedAt: new Date(), owner: null, tickets: [] } });
    return this.one(id);
  }

  private view(b: any, already?: boolean) {
    const { _id, title, message, link, target, role, channel, status, stage, why, resumeAt, people, phones, phonesSent, phonesFailed, phonesGone, phoneWhy, emails, emailsSent, emailsFailed, createdAt, endedAt } = b;
    return {
      id: String(_id), title, message, link, target, role, channel, status, stage, why: why ?? undefined, resumeAt: resumeAt ?? undefined, people, phones, phonesSent, phonesFailed, phonesGone, phoneWhy, emails, emailsSent, emailsFailed, createdAt, endedAt,
      // The app's admin page reads this one
      sent: people, ...(already !== undefined && { already }),
    };
  }

  // ─── Sending ───────────────────────────────────────────────────────────────

  /** Picks up what is due: new messages, those cut short by a restart, and those that were waiting */
  @Cron(CronExpression.EVERY_MINUTE)
  async work(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      for (;;) {
        const now = new Date();
        const owner = randomUUID();
        const b = await this.broadcasts.findOneAndUpdate(
          { site: this.site, $or: [{ status: 'sending', lockedUntil: { $lt: now } }, { status: 'waiting', resumeAt: { $lte: now } }] },
          { $set: { status: 'sending', owner, lockedUntil: new Date(Date.now() + LOCK_MS), why: null, resumeAt: null } },
          { sort: { createdAt: 1 }, new: true },
        ).lean();
        if (!b) return;
        await this.run(b, owner);
      }
    } catch (e: any) {
      this.logger.error(`Broadcasts: ${e?.message}`);
    } finally {
      this.running = false;
    }
  }

  /** Notes how far it got and keeps hold of it. Throws when it was stopped or another server took it. */
  private async note(id: any, owner: string, set: Record<string, any> = {}, more: Record<string, any> = {}) {
    const b = await this.broadcasts.findOneAndUpdate({ _id: id, owner, status: 'sending' }, { $set: { ...set, lockedUntil: new Date(Date.now() + LOCK_MS) }, ...more }, { new: true }).lean();
    if (!b) throw new Stopped();
    return b;
  }

  private async run(start: any, owner: string): Promise<void> {
    const id = start._id;
    let b = start;
    try {
      if (Date.now() - new Date(b.createdAt).getTime() > (b.stage === 'email' ? GIVE_UP_EMAIL_MS : GIVE_UP_MS)) {
        await this.note(id, owner, { status: 'failed', why: 'too_late', endedAt: new Date(), tickets: [] });
        return;
      }
      const usesEmail = b.channel !== AdminNotifChannel.PUSH;
      if (b.stage === 'list') { await this.fillLists(b, owner); b = await this.note(id, owner, { stage: 'push', after: null }); }
      if (b.stage === 'push') { await this.sendPushes(b, owner); b = await this.note(id, owner, { stage: usesEmail ? 'email' : 'check', after: null }); }
      if (b.stage === 'email') { await this.sendEmails(b, owner); b = await this.note(id, owner, { stage: 'check', after: null }); }
      if (b.stage === 'check') await this.checkPhones(b, owner);
      await this.note(id, owner, { status: 'done', stage: 'end', endedAt: new Date(), tickets: [] });
      this.logger.log(`Broadcast ${id} finished`);
    } catch (e: any) {
      if (e instanceof Stopped) return;
      const tries = (b.tries ?? 0) + 1;
      const known = e instanceof Later;
      this.logger.warn(`Broadcast ${id} pauses: ${e?.message}`);
      // Waiting for the email limit isn't a failure: it isn't counted
      const limit = known && /_limit$/.test(e.why);
      const over = !limit && tries >= MAX_TRIES;
      await this.broadcasts.updateOne({ _id: id, owner, status: 'sending' }, {
        $set: over
          ? { status: 'failed', why: known ? e.why : 'provider', endedAt: new Date(), tickets: [] }
          : { status: 'waiting', why: known ? e.why : 'provider', resumeAt: new Date(Date.now() + (known ? e.ms : 2 * MIN)), ...(!limit && { tries }) },
      });
    }
  }

  /** The people of this stage, a group at a time, starting after the last one handled */
  private async *groups(filter: Record<string, any>, after: any, size: number, fields: string): AsyncGenerator<any[]> {
    let last = after ?? null;
    for (;;) {
      const rows: any[] = await this.users.find(last ? { $and: [filter, { _id: { $gt: last } }] } : filter).sort({ _id: 1 }).limit(size).select(fields).lean().exec();
      if (!rows.length) return;
      yield rows;
      last = rows[rows.length - 1]._id;
    }
  }

  /** The message in everyone's notifications, in the app and on the site */
  private async fillLists(b: any, owner: string) {
    const broadcastId = String(b._id);
    for await (const rows of this.groups(this.who(b), b.after, 500, '_id')) {
      const ids = rows.map((u) => u._id);
      // After a restart, part of this group may have it already
      const had = new Set((await this.notifications.find({ userId: { $in: ids }, 'metadata.broadcastId': broadcastId }).select('userId').lean().exec()).map((n: any) => String(n.userId)));
      const fresh = ids.filter((i) => !had.has(String(i)));
      if (fresh.length) {
        const saved = await this.notifications.insertMany(fresh.map((userId) => ({
          userId, type: b.type, title: b.title, message: b.message, link: b.link, metadata: { ...(b.metadata ?? {}), sentByAdmin: String(b.adminId), broadcastId },
        })));
        saved.forEach((n: any) => { try { this.gateway.sendNotificationToUser(String(n.userId), n.toObject()); } catch { /* they'll see it when they open it */ } });
      }
      await this.note(b._id, owner, { after: ids[ids.length - 1] });
    }
  }

  private async sendPushes(b: any, owner: string) {
    const seen = new Set<string>();
    for await (const rows of this.groups(this.withPhone(this.who(b)), b.after, 100, '_id pushTokens')) {
      const phones: { userId: string; token: string }[] = [];
      rows.forEach((u) => (u.pushTokens ?? []).forEach((t: any) => { if (!seen.has(t.token)) { seen.add(t.token); phones.push({ userId: String(u._id), token: t.token }); } }));
      const r = await this.push.sendMany(phones, { title: b.title, body: b.message, data: { route: b.link, type: b.type } });
      // Nothing went out: the same group is tried again in a moment
      if (r.unreachable) throw new Later('provider', 2 * MIN);
      await this.note(b._id, owner, { after: rows[rows.length - 1]._id, ...(r.why && { phoneWhy: r.why }) }, {
        $inc: { phonesSent: r.tickets.length, phonesFailed: r.failed, phonesGone: r.gone }, $push: { tickets: { $each: r.tickets } },
      });
    }
  }

  private async sendEmails(b: any, owner: string) {
    const filter = this.withEmail(this.who(b));
    let after = b.after;
    let size = 100;
    for (;;) {
      const { value: rows } = await this.groups(filter, after, size, '_id email name appLanguage').next();
      if (!rows) return;
      const r = await this.email.sendAdminNotificationBatch(rows, { title: b.title, message: b.message, link: b.link }, String(b._id));
      // Less than a full group is left for today: use it up with small ones before waiting
      if ((r.wait === 'daily' || r.wait === 'monthly') && size > 10) { size = 10; continue; }
      if (r.wait === 'daily') throw new Later('daily_limit', 60 * MIN);
      if (r.wait === 'monthly') throw new Later('monthly_limit', 6 * 60 * MIN);
      if (r.wait) throw new Later(r.why ?? 'provider', 3 * MIN);
      after = rows[rows.length - 1]._id;
      await this.note(b._id, owner, { after }, { $inc: { emailsSent: r.sent, emailsFailed: r.failed } });
      // The provider takes a few requests a second
      await this.pause(700);
    }
  }

  /** Expo only says it took the message. A little later it knows what Apple and Google answered. */
  private async checkPhones(b: any, owner: string) {
    let left = ((await this.broadcasts.findById(b._id).select('+tickets').lean()) as any)?.tickets ?? [];
    for (let i = 0; left.length && i < 5; i++) {
      await this.pause(i === 0 ? 15_000 : 30_000);
      const r = await this.push.receipts(left);
      const lost = r.failed + r.gone;
      left = r.unknown;
      await this.note(b._id, owner, { tickets: left, ...(r.why && { phoneWhy: r.why }) }, { $inc: { phonesSent: -lost, phonesFailed: r.failed, phonesGone: r.gone } });
    }
  }
}
