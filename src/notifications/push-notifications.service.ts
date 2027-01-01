import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Expo as ExpoType, ExpoPushMessage, ExpoPushTicket } from 'expo-server-sdk';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { DevicesService } from '../devices/devices.service';
import { pushImageUrl } from './push-image';
import { channelFor, cleanTitle, shortBody, threadFor } from './push-copy';

// Forces a genuine runtime dynamic import, bypassing TypeScript's
// CommonJS transpilation of `import()` into `require()`.
const dynamicImport = new Function('modulePath', 'return import(modulePath)') as (
  modulePath: string,
) => Promise<any>;

/** One phone, with its own words when they differ from the others' */
export interface PushTo { userId: string; token: string; own?: { title: string; body: string; data?: Record<string, any> } }

@Injectable()
export class PushNotificationsService implements OnModuleInit {
  private readonly logger = new Logger(PushNotificationsService.name);
  private expo: ExpoType;
  private ExpoClass: typeof ExpoType;

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private devicesService: DevicesService,
  ) {}

  async onModuleInit() {
    const { Expo } = await dynamicImport('expo-server-sdk');
    this.ExpoClass = Expo;

    const accessToken = process.env.EXPO_ACCESS_TOKEN;
    if (!accessToken) {
      this.logger.warn(
        '⚠️  EXPO_ACCESS_TOKEN is not set! Push notifications will likely fail. ' +
        'Generate one at https://expo.dev → Settings → Access Tokens',
      );
    }
    this.expo = new Expo({ accessToken: accessToken || undefined });
    this.logger.log(`Expo Push SDK initialised (accessToken: ${accessToken ? 'YES' : 'MISSING'})`);
  }

  /**
   * Unread notifications + unread chat messages, for the number on the app icon. Reads the
   * collections through the shared connection (no module import, so no cycle). Undefined if
   * it can't tell: the push then leaves the badge as it is.
   */
  private async unreadTotal(userId: string): Promise<number | undefined> {
    try {
      if (!Types.ObjectId.isValid(userId)) return undefined;
      const id = new Types.ObjectId(userId);
      const models = this.userModel.db.models;
      const notifs = models.Notification ? await models.Notification.countDocuments({ userId: id, read: false }) : 0;
      let chat = 0;
      if (models.Conversation) {
        const [row] = await models.Conversation.aggregate([
          { $match: { 'participants.userId': id } },
          { $unwind: '$participants' },
          { $match: { 'participants.userId': id } },
          { $group: { _id: null, n: { $sum: { $ifNull: ['$participants.unreadCount', 0] } } } },
        ]);
        chat = Number(row?.n) || 0;
      }
      return notifs + chat;
    } catch {
      return undefined;
    }
  }

  /**
   * One message to many phones, a hundred at a time. `unreachable`: Expo couldn't be reached and
   * nothing at all went out, so the caller can try the same phones again later.
   */
  async sendMany(
    phones: PushTo[],
    payload: { title: string; body: string; data?: Record<string, any> },
    pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  ): Promise<{ tickets: { id: string; token: string }[]; failed: number; gone: number; why?: string; unreachable?: boolean }> {
    const out = { tickets: [] as { id: string; token: string }[], failed: 0, gone: 0 } as { tickets: { id: string; token: string }[]; failed: number; gone: number; why?: string; unreachable?: boolean };
    const good = phones.filter((p) => this.ExpoClass.isExpoPushToken(p.token));
    out.failed += phones.length - good.length;
    // The number on each app icon, ten people at a time
    const badges = new Map<string, number | undefined>();
    const people = [...new Set(good.map((p) => p.userId))];
    for (let i = 0; i < people.length; i += 10) {
      await Promise.all(people.slice(i, i + 10).map(async (id) => { badges.set(id, await this.unreadTotal(id)); }));
    }
    const messages = good.map(({ userId, token, own }): ExpoPushMessage => {
      const { title: raw, body, data } = own ?? payload;
      const badge = badges.get(userId);
      return {
        to: token, sound: 'default', title: cleanTitle(raw) || raw, body: shortBody(body), data: data ?? {}, channelId: channelFor(data?.type),
        // "normal" waits for the phone to wake up: a message to everyone should arrive now
        priority: 'high',
        ...(typeof badge === 'number' ? { badge } : {}),
      };
    });

    const goneTokens: string[] = [];
    const read = (tickets: ExpoPushTicket[], sent: ExpoPushMessage[]) => tickets.forEach((t, i) => {
      const token = sent[i].to as string;
      if (t.status === 'ok') out.tickets.push({ id: t.id, token });
      else if (t.details?.error === 'DeviceNotRegistered') { out.gone += 1; goneTokens.push(token); }
      else { out.failed += 1; out.why = t.details?.error ?? 'refused'; }
    });
    const passing = (e: any) => !e?.statusCode || e.statusCode === 429 || e.statusCode >= 500;
    let blocked = 0;
    for (const chunk of this.expo.chunkPushNotifications(messages)) {
      let err: any;
      for (let i = 0; i < 3; i++) {
        try { read(await this.expo.sendPushNotificationsAsync(chunk), chunk); err = undefined; break; } catch (e) {
          err = e;
          if (!passing(e)) break;
          await pause(2000 * (i + 1));
        }
      }
      if (!err) continue;
      this.logger.warn(`Push group refused: ${err?.code ?? err?.statusCode ?? err?.message}`);
      if (passing(err)) { blocked += chunk.length; out.why = 'provider'; continue; }
      // One bad phone (say, from a test build) refuses the whole group: then each goes alone
      for (const one of chunk) {
        try { read(await this.expo.sendPushNotificationsAsync([one]), [one]); } catch (e: any) { out.failed += 1; out.why = e?.code ?? 'refused'; }
      }
    }
    if (goneTokens.length) await this.devicesService.removeInvalidTokens(goneTokens);
    if (blocked && blocked === messages.length) return { ...out, unreachable: true };
    out.failed += blocked;
    return out;
  }

  /** What Apple and Google answered. Phones where the app was removed are forgotten. */
  async receipts(tickets: { id: string; token: string }[]): Promise<{ failed: number; gone: number; why?: string; unknown: { id: string; token: string }[] }> {
    const out = { failed: 0, gone: 0, unknown: [] as { id: string; token: string }[] } as { failed: number; gone: number; why?: string; unknown: { id: string; token: string }[] };
    const byId = new Map(tickets.map((t) => [t.id, t]));
    const goneTokens: string[] = [];
    for (const ids of this.expo.chunkPushNotificationReceiptIds(tickets.map((t) => t.id))) {
      let got: Record<string, any> = {};
      try { got = await this.expo.getPushNotificationReceiptsAsync(ids); } catch (e: any) { this.logger.warn(`Receipts: ${e?.message}`); }
      for (const id of ids) {
        const r = got[id];
        if (!r) out.unknown.push(byId.get(id)!);
        else if (r.status === 'error') {
          if (r.details?.error === 'DeviceNotRegistered') { out.gone += 1; goneTokens.push(byId.get(id)!.token); } else { out.failed += 1; out.why = r.details?.error ?? 'refused'; }
        }
      }
    }
    if (goneTokens.length) await this.devicesService.removeInvalidTokens(goneTokens);
    return out;
  }

 async sendToUser(
  userId: string,
  payload: {
    title: string;
    body: string;
    data?: Record<string, any>;
    /** Big photo under the text (e.g. the listing's main photo) */
    image?: string;
    /** Number on the app icon: everything still unread (notifications + messages) */
    badge?: number;
  },
): Promise<void> {
  try {
      if (!userId) return;
      const userStr = userId.toString();
      this.logger.log(`📨 sendToUser called for user=${userStr}, title="${payload.title}"`);

      const user = await this.userModel.findById(userStr).lean().catch(() => null);

      if (!user) {
        this.logger.warn(`User ${userStr} not found in database — cannot send push`);
        return;
      }

      if (!user?.pushTokens?.length) {
        this.logger.warn(
          `🚫 No push tokens for user ${userStr}. ` +
          `The user must open the app on a real device and grant notification permission first.`,
        );
        return;
      }

      this.logger.log(`Found ${user.pushTokens.length} push token(s) for user ${userStr}: ${
        user.pushTokens.map((t: any) => `${t.platform}:${t.token.slice(0, 25)}...`).join(', ')
      }`);

      if (user.pushNotifications === false) {
        this.logger.debug(`User ${userStr} has push notifications disabled in preferences`);

        return;
      }

      // Photo: Android shows it directly; iPhone needs the app's notification
      // service extension (assets/NotificationService.m), which reads it from
      // richContent or data.image. Without the extension the push still
      // arrives, just without the photo.
      const image = pushImageUrl(payload.image);
      // Stacks with its conversation / booking: the iPhone extension reads data.threadId
      const threadId = threadFor(payload.data);
      const data = { ...(payload.data ?? {}), ...(image ? { image } : {}), ...(threadId ? { threadId } : {}) };
      const channelId = channelFor(payload.data?.type);
      const badge = payload.badge ?? (await this.unreadTotal(userStr));
      const title = cleanTitle(payload.title);
      const bodyText = shortBody(payload.body);

      const messages: ExpoPushMessage[] = [];
      for (const { token } of user.pushTokens) {
        if (!this.ExpoClass.isExpoPushToken(token)) {
          this.logger.warn(`Invalid Expo push token skipped: ${token}`);
          continue;
        }
        const message: ExpoPushMessage = {
          to: token,
          sound: 'default',
          title,
          body: bodyText,
          data,
          // Older app versions don't have these channels yet: Android then uses the default one
          channelId,
          priority: channelId === 'updates' ? 'normal' : 'high',
          ...(typeof badge === 'number' ? { badge: Math.max(0, Math.floor(badge)) } : {}),
        };
        if (image) {
          // richContent / mutableContent need expo-server-sdk 3.15+; the cast
          // keeps older typings compiling (older SDKs just pass the fields on)
          (message as any).richContent = { image };
          (message as any).mutableContent = true;
        }
        messages.push(message);
      }

     const chunks = this.expo.chunkPushNotifications(messages);
    const invalidTokens: string[] = [];
    const ticketIds: string[] = [];        // ← collect ticket ids
    const ticketTokenMap = new Map<string, string>(); // ticket id → token, for logging

    for (const chunk of chunks) {
      try {
        const tickets: ExpoPushTicket[] = await this.expo.sendPushNotificationsAsync(chunk);
        tickets.forEach((ticket, i) => {
          if (ticket.status === 'ok') {
            this.logger.log(`Ticket accepted by Expo (not yet confirmed delivered): ${ticket.id}`);
            ticketIds.push(ticket.id);
            ticketTokenMap.set(ticket.id, chunk[i].to as string);
          } else if (ticket.status === 'error') {
            this.logger.error(`❌ Push error: ${ticket.message}`);
            if (ticket.details?.error === 'DeviceNotRegistered') {
              invalidTokens.push(chunk[i].to as string);
            }
          }
        });
      } catch (err: any) {
        this.logger.error(`Push chunk failed: ${err?.message}`);
      }
    }

    if (invalidTokens.length) {
      await this.devicesService.removeInvalidTokens(invalidTokens);
    }

    // ← NEW: check receipts ~a few seconds later (Expo recommends waiting;
    // don't block the request thread on it — fire and forget is fine here)
    if (ticketIds.length) {
      setTimeout(() => this.checkReceipts(ticketIds, ticketTokenMap), 15_000);
    }
  } catch (err: any) {
    this.logger.error(`sendToUser error: ${err?.message}`);
  }
}

private async checkReceipts(ticketIds: string[], ticketTokenMap: Map<string, string>) {
  const receiptChunks = this.expo.chunkPushNotificationReceiptIds(ticketIds);
  for (const chunk of receiptChunks) {
    try {
      const receipts = await this.expo.getPushNotificationReceiptsAsync(chunk);
      for (const [ticketId, receipt] of Object.entries(receipts)) {
        if (receipt.status === 'error') {
          this.logger.error(
            `🚨 Delivery FAILED for token ${ticketTokenMap.get(ticketId)}: ` +
            `${receipt.message} (${receipt.details?.error ?? 'unknown'})`,
          );
          this.logger.error(`Full receipt: ${JSON.stringify(receipt)}`);
          if (receipt.details?.error === 'DeviceNotRegistered') {
            await this.devicesService.removeInvalidTokens([ticketTokenMap.get(ticketId)!]);
          }
        } else {
          this.logger.log(`✅ Confirmed delivered: ${ticketTokenMap.get(ticketId)}`);
        }
      }
    } catch (err: any) {
      this.logger.error(`Receipt check failed: ${err?.message}`);
    }
  }
  }
}
