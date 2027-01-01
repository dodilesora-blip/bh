import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Property, ApprovalStatus } from '../properties/schemas/property.schema';
import { isEventDay } from './event-calendar';
import { PushNotificationsService } from './push-notifications.service';

/**
 * "We missed you" — one push to someone who hasn't opened the app for 3 days.
 *
 * "Opened the app" = the last time one of their sessions was used (the app renews its
 * token when it opens, which stamps the session). Once a day, people whose last use is
 * 3 to 7 days old get one push, with the strongest reason to come back that is true:
 *   1. unread messages        → "You have 2 unread messages"
 *   2. new homes in their city → "8 new homes in Douala"
 *   3. otherwise               → a short invitation, one of a few, changing each time
 * Rules:
 *  - one push per absence: nothing again until they've opened the app since
 *  - only if push is on and they kept "Tips and offers" on (Settings → Notifications)
 *  - not on a day they already got a listing reminder
 *  - the 7-day edge keeps long-gone accounts out (no burst the day this goes live)
 * Turn off with COMEBACK_PUSHES=off; COMEBACK_AFTER_DAYS changes the 3 days.
 */
const BATCH = 500;
const DAY = 24 * 3600_000;
const NEW_HOMES_MIN = 3;

type Lang = 'en' | 'fr';

export const COMEBACK_TEXT: Record<Lang, {
  unreadTitle: (n: number) => string;
  unreadBody: string;
  newTitle: (n: number, city: string) => string;
  newBody: string;
  generic: Array<{ title: string; body: string }>;
}> = {
  en: {
    unreadTitle: (n) => (n === 1 ? 'You have an unread message' : `You have ${n} unread messages`),
    unreadBody: 'Someone is waiting for your answer on HoroHouse.',
    newTitle: (n, c) => `${n} new homes in ${c}`,
    newBody: 'Listed since your last visit. Take a look before they’re gone.',
    generic: [
      { title: 'Your next place is waiting', body: 'New homes are added every day. Come and see what’s new.' },
      { title: 'Planning a trip or a move?', body: 'Find a room, an apartment or a hall in a few taps.' },
      { title: 'It’s been a few days', body: 'See the homes and halls added near you.' },
    ],
  },
  fr: {
    unreadTitle: (n) => (n === 1 ? 'Vous avez un message non lu' : `Vous avez ${n} messages non lus`),
    unreadBody: 'Quelqu’un attend votre réponse sur HoroHouse.',
    newTitle: (n, c) => `${n} nouveaux logements à ${c}`,
    newBody: 'Publiés depuis votre dernière visite. Jetez un œil avant qu’ils partent.',
    generic: [
      { title: 'Votre prochain logement vous attend', body: 'De nouveaux logements arrivent chaque jour. Venez voir les nouveautés.' },
      { title: 'Un voyage ou un déménagement en vue ?', body: 'Trouvez une chambre, un appartement ou une salle en quelques secondes.' },
      { title: 'Ça fait quelques jours', body: 'Découvrez les logements et les salles ajoutés près de chez vous.' },
    ],
  },
};

/** The push for one person, from what's true for them (pure, for tests) */
export function comebackMessage(
  lang: Lang,
  facts: { unread: number; newHomes: number; city?: string; seed: number },
): { title: string; body: string; route: string; kind: 'unread' | 'new_homes' | 'generic' } {
  const t = COMEBACK_TEXT[lang];
  if (facts.unread > 0) return { title: t.unreadTitle(facts.unread), body: t.unreadBody, route: '/inbox', kind: 'unread' };
  if (facts.city && facts.newHomes >= NEW_HOMES_MIN) {
    return { title: t.newTitle(facts.newHomes, facts.city), body: t.newBody, route: '/', kind: 'new_homes' };
  }
  const g = t.generic[Math.abs(facts.seed) % t.generic.length];
  return { ...g, route: '/', kind: 'generic' };
}

@Injectable()
export class ComebackScheduler {
  private readonly logger = new Logger(ComebackScheduler.name);
  private running = false;

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Property.name) private propertyModel: Model<any>,
    private push: PushNotificationsService,
  ) {}

  // 11:00 in Cameroon: late morning, a good time to be reminded
  @Cron('0 11 * * *', { name: 'comeback-pushes', timeZone: 'Africa/Douala' })
  async run(): Promise<void> {
    if ((process.env.COMEBACK_PUSHES ?? '').toLowerCase() === 'off') return;
    // That day everyone already gets a message (event-calendar.ts)
    if (isEventDay(new Date())) return;
    if (this.running) return;
    this.running = true;
    try {
      const sent = await this.sendBatch();
      if (sent) this.logger.log(`Comeback pushes sent: ${sent}`);
    } catch (err: any) {
      this.logger.error(`Comeback pushes failed: ${err?.message}`);
    } finally {
      this.running = false;
    }
  }

  async sendBatch(now = new Date()): Promise<number> {
    const afterDays = Math.max(1, Number(process.env.COMEBACK_AFTER_DAYS) || 3);
    const seenBefore = new Date(now.getTime() - afterDays * DAY);
    const seenAfter = new Date(now.getTime() - (afterDays + 4) * DAY);
    const listingNudgeSince = new Date(now.getTime() - DAY);

    const users: any[] = await this.userModel.aggregate([
      {
        $match: {
          isActive: { $ne: false },
          pushNotifications: { $ne: false },
          'notificationPrefs.offers': { $ne: false },
          'pushTokens.0': { $exists: true },
          'sessions.0': { $exists: true },
          $or: [{ lastListingNudgeAt: { $exists: false } }, { lastListingNudgeAt: { $lt: listingNudgeSince } }],
        },
      },
      { $addFields: { lastSeen: { $max: '$sessions.lastActive' } } },
      { $match: { lastSeen: { $lte: seenBefore, $gte: seenAfter } } },
      // One per absence: never twice since they last opened the app
      {
        $match: {
          $expr: {
            $or: [
              { $eq: [{ $ifNull: ['$lastComebackPushAt', null] }, null] },
              { $lt: ['$lastComebackPushAt', '$lastSeen'] },
            ],
          },
        },
      },
      { $project: { _id: 1, lastSeen: 1, appLanguage: 1, city: 1 } },
      { $limit: BATCH },
    ]);
    if (!users.length) return 0;

    let sent = 0;
    for (const u of users) {
      try {
        if (await this.sendOne(u, now)) sent++;
      } catch (err: any) {
        this.logger.warn(`Comeback push for ${u._id} failed: ${err?.message}`);
      }
    }
    return sent;
  }

  private async sendOne(u: any, now: Date): Promise<boolean> {
    const userId = new Types.ObjectId(String(u._id));
    const lastSeen = new Date(u.lastSeen);

    // Claim first, so a crash or a second server can never send it twice
    const claimed = await this.userModel.updateOne(
      { _id: userId, $or: [{ lastComebackPushAt: { $exists: false } }, { lastComebackPushAt: { $lt: lastSeen } }] },
      { $set: { lastComebackPushAt: now } },
    );
    if (!claimed.modifiedCount) return false;

    const city = typeof u.city === 'string' && u.city.trim() ? u.city.trim() : undefined;
    const [unread, newHomes] = await Promise.all([this.unreadMessages(userId), city ? this.newHomesIn(city, lastSeen, userId) : 0]);
    const lang: Lang = u.appLanguage === 'en' ? 'en' : 'fr';
    const msg = comebackMessage(lang, { unread, newHomes, city, seed: Math.floor(now.getTime() / DAY) + userId.getTimestamp().getTime() });

    await this.push.sendToUser(String(userId), {
      title: msg.title,
      body: msg.body,
      data: { route: msg.route, type: 'comeback', kind: msg.kind },
    });
    return true;
  }

  /** Chat messages waiting for them */
  private async unreadMessages(userId: Types.ObjectId): Promise<number> {
    const Conversation = this.userModel.db.models.Conversation;
    if (!Conversation) return 0;
    const [row] = await Conversation.aggregate([
      { $match: { 'participants.userId': userId } },
      { $unwind: '$participants' },
      { $match: { 'participants.userId': userId } },
      { $group: { _id: null, n: { $sum: { $ifNull: ['$participants.unreadCount', 0] } } } },
    ]);
    return Number(row?.n) || 0;
  }

  /** Approved listings in their city published since they last came (not their own) */
  private newHomesIn(city: string, since: Date, userId: Types.ObjectId): Promise<number> {
    const exact = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    return this.propertyModel.countDocuments({
      city: exact,
      isActive: true,
      approvalStatus: ApprovalStatus.APPROVED,
      createdAt: { $gt: since },
      ownerId: { $ne: userId },
    });
  }
}
