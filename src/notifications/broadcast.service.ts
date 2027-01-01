import { randomUUID } from 'crypto';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { EmailService } from '../email/email.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { AdminAudienceDto, AdminNotifChannel, AdminNotifTarget, AdminSendNotificationDto } from './dto/admin-send-notification.dto';
import { firstName, isOwner, langOf, withName, Words } from './event-calendar';
import { NotificationsGateway } from './notifications.gateway';
import { PushNotificationsService, type PushTo } from './push-notifications.service';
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
/** On the email provider's free plan (100 a day), most are kept for sign-up codes and bookings */
const FREE_PLAN_MAX = 50;

export interface EventTexts { fr: Words; en: Words; ownerFr?: Words; ownerEn?: Words; art?: string }
/** The words for one person: their language, their kind of account, their first name */
export function wordsFor(t: EventTexts, u: { name?: string; role?: string; appLanguage?: string }): Words & { lang: 'fr' | 'en'; owner: boolean } {
  const lang = langOf(u.appLanguage);
  const owner = isOwner(u.role);
  const w = (owner && (lang === 'fr' ? t.ownerFr : t.ownerEn)) || t[lang];
  const name = firstName(u.name);
  return { title: withName(w.title, name), message: withName(w.message, name), more: w.more && withName(w.more, name), lang, owner };
}
/** A page that exists in the app and on the website */
const pageFor = (owner: boolean) => (owner ? '/hosting' : '/explore');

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

  /** Who a stage writes to. Messages for a big day also leave out those who turned "Tips and offers" off. */
  private reach(b: any, how: 'phone' | 'email') {
    const who = how === 'phone' ? this.withPhone(this.who(b)) : this.withEmail(this.who(b));
    return b.event ? { ...who, 'notificationPrefs.offers': { $ne: false } } : who;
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

  /** The message of a big day, to everyone (or to one person, as a test). False when it was already sent. */
  async startEvent(e: { event: string; texts: EventTexts; until: Date; requestId?: string; only?: string }): Promise<boolean> {
    if (e.requestId && (await this.broadcasts.findOne({ requestId: e.requestId }).lean())) return false;
    const to = e.only ? { target: AdminNotifTarget.USERS, userIds: [new Types.ObjectId(e.only)] } : { target: AdminNotifTarget.ALL };
    const as = { ...to, event: e.event };
    const [people, emails, tokens] = await Promise.all([
      this.users.countDocuments(this.who(to)), this.users.countDocuments(this.reach(as, 'email')), this.users.distinct('pushTokens.token', this.reach(as, 'phone')),
    ]);
    try {
      await this.broadcasts.create({
        ...as, requestId: e.requestId, site: this.site, texts: e.texts, until: e.until, title: withName(e.texts.fr.title, ''), message: withName(e.texts.fr.message, ''),
        type: NotificationType.SYSTEM, metadata: { event: e.event }, channel: AdminNotifChannel.BOTH, stage: 'list', lockedUntil: new Date(0), people, phones: tokens.length, emails,
      } as any);
    } catch (err: any) {
      if (err?.code === 11000) return false;
      throw err;
    }
    setImmediate(() => void this.work());
    return true;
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
    const { event, _id, title, message, link, target, role, channel, status, stage, why, resumeAt, people, phones, phonesSent, phonesFailed, phonesGone, phoneWhy, emails, emailsSent, emailsFailed, createdAt, endedAt } = b;
    return {
      id: String(_id), event, title, message, link, target, role, channel, status, stage, why: why ?? undefined, resumeAt: resumeAt ?? undefined, people, phones, phonesSent, phonesFailed, phonesGone, phoneWhy, emails, emailsSent, emailsFailed, createdAt, endedAt,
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
      if (this.over(b) || Date.now() - new Date(b.createdAt).getTime() > (b.stage === 'email' ? GIVE_UP_EMAIL_MS : GIVE_UP_MS)) {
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

  private over = (b: any) => !!b.until && Date.now() > new Date(b.until).getTime();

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
    for await (const rows of this.groups(this.who(b), b.after, 500, '_id name role appLanguage')) {
      const ids = rows.map((u) => u._id);
      // After a restart, part of this group may have it already
      const had = new Set((await this.notifications.find({ userId: { $in: ids }, 'metadata.broadcastId': broadcastId }).select('userId').lean().exec()).map((n: any) => String(n.userId)));
      const fresh = rows.filter((u) => !had.has(String(u._id)));
      if (fresh.length) {
        const saved = await this.notifications.insertMany(fresh.map((u) => {
          const w = b.texts && wordsFor(b.texts, u);
          return {
            userId: u._id, type: b.type, title: w?.title ?? b.title, message: w?.message ?? b.message, link: w ? pageFor(w.owner) : b.link,
            metadata: { ...(b.metadata ?? {}), ...(b.adminId && { sentByAdmin: String(b.adminId) }), broadcastId },
          };
        }));
        saved.forEach((n: any) => { try { this.gateway.sendNotificationToUser(String(n.userId), n.toObject()); } catch { /* they'll see it when they open it */ } });
      }
      await this.note(b._id, owner, { after: ids[ids.length - 1] });
    }
  }

  private async sendPushes(b: any, owner: string) {
    const seen = new Set<string>();
    for await (const rows of this.groups(this.reach(b, 'phone'), b.after, 100, '_id pushTokens name role appLanguage')) {
      if (this.over(b)) throw new Later('too_late', 0);
      const phones: PushTo[] = [];
      rows.forEach((u) => {
        const w = b.texts && wordsFor(b.texts, u);
        const own = w && { title: w.title, body: w.message, data: { route: pageFor(w.owner), type: b.type, event: b.event } };
        (u.pushTokens ?? []).forEach((t: any) => { if (!seen.has(t.token)) { seen.add(t.token); phones.push({ userId: String(u._id), token: t.token, own }); } });
      });
      const r = await this.push.sendMany(phones, { title: b.title, body: b.message, data: { route: b.link, type: b.type } });
      // Nothing went out: the same group is tried again in a moment
      if (r.unreachable) throw new Later('provider', 2 * MIN);
      await this.note(b._id, owner, { after: rows[rows.length - 1]._id, ...(r.why && { phoneWhy: r.why }) }, {
        $inc: { phonesSent: r.tickets.length, phonesFailed: r.failed, phonesGone: r.gone }, $push: { tickets: { $each: r.tickets } },
      });
    }
  }

  private async sendEmails(b: any, owner: string) {
    const filter = this.reach(b, 'email');
    let after = b.after;
    // For a big day, a small group first: the provider's answer says whether it's the free plan
    let size = b.event ? 10 : 100;
    let sent = b.emailsSent ?? 0;
    for (;;) {
      if (this.over(b)) throw new Later('too_late', 0);
      const { value: rows } = await this.groups(filter, after, size, '_id email name role appLanguage').next();
      if (!rows) return;
      const r = await this.email.sendAdminNotificationBatch(rows, b.texts
        ? (p: any) => { const w = wordsFor(b.texts, p); return { ...w, art: b.texts.art, link: pageFor(w.owner) }; }
        : { title: b.title, message: b.message, link: b.link }, String(b._id));
      // Less than a full group is left for today: use it up with small ones before waiting
      if ((r.wait === 'daily' || r.wait === 'monthly') && size > 10) { size = 10; continue; }
      if (r.wait === 'daily') throw new Later('daily_limit', 60 * MIN);
      if (r.wait === 'monthly') throw new Later('monthly_limit', 6 * 60 * MIN);
      if (r.wait) throw new Later(r.why ?? 'provider', 3 * MIN);
      after = rows[rows.length - 1]._id;
      await this.note(b._id, owner, { after }, { $inc: { emailsSent: r.sent, emailsFailed: r.failed } });
      sent += r.sent;
      if (b.event) {
        if (r.usedToday === undefined) size = 100;
        else if (sent >= FREE_PLAN_MAX || r.usedToday >= FREE_PLAN_MAX) { await this.note(b._id, owner, { why: 'free_plan' }); return; }
      }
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
