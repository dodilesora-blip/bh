import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { BroadcastService, EventTexts } from './broadcast.service';
import { EventSettingDto } from './dto/event-setting.dto';
import { EVENTS, EventDay, inCameroon, Words } from './event-calendar';
import { EventSetting, EventSettingDocument } from './schemas/event-setting.schema';

/** A restart or a deploy may make it late. Later than this, the moment has passed: it isn't sent at all. */
const LATE_MIN = 3 * 60;
const SIDES = ['fr', 'en', 'ownerFr', 'ownerEn'] as const;
type Side = (typeof SIDES)[number];

/**
 * Sends the message of each big day by itself: phones, emails and the list in the app.
 * Once per event and year, whatever happens: the broadcast carries "event-<key>-<year>" and the
 * database refuses a second one. Turn everything off with EVENT_MESSAGES=off.
 */
@Injectable()
export class EventMessagesService {
  private readonly logger = new Logger(EventMessagesService.name);

  constructor(
    @InjectModel(EventSetting.name) private settings: Model<EventSettingDocument>,
    private broadcasts: BroadcastService,
    private config: ConfigService,
  ) {}

  /** A developer's computer shares the live database: only the real site may write to people */
  private get live(): boolean {
    return !/localhost|127\.0\.0\.1/.test(this.config.get<string>('FRONTEND_URL', 'http://localhost'))
      && (process.env.EVENT_MESSAGES ?? '').toLowerCase() !== 'off';
  }

  @Cron(CronExpression.EVERY_5_MINUTES, { name: 'event-messages' })
  async run(now = new Date()): Promise<void> {
    if (!this.live) return;
    try {
      const { year, day, minutes, midnight } = inCameroon(now);
      const saved = await this.saved();
      for (const e of EVENTS) {
        const s = saved.get(e.key);
        if (!this.isOn(e, s) || this.dayOf(e, s, year) !== day) continue;
        const late = minutes - toMinutes(s?.time ?? e.time);
        if (late < 0 || late > LATE_MIN) continue;
        const started = await this.broadcasts.startEvent({ requestId: `event-${e.key}-${year}`, event: e.key, texts: this.texts(e, s), until: midnight });
        if (started) this.logger.log(`Message of the day: ${e.key}`);
      }
    } catch (err: any) {
      this.logger.error(`Event messages: ${err?.message}`);
    }
  }

  // ─── For the admin page ────────────────────────────────────────────────────

  /** The year ahead, the next one first */
  async list(now = new Date()) {
    const saved = await this.saved();
    const { year, day } = inCameroon(now);
    const rows = EVENTS.map((e) => {
      const s = saved.get(e.key);
      const y = this.dayOf(e, s, year) >= day ? year : year + 1;
      return this.view(e, s, y);
    });
    return { live: this.live, events: rows.sort((a, b) => a.date.localeCompare(b.date)) };
  }

  async change(key: string, dto: EventSettingDto, now = new Date()) {
    const e = this.find(key);
    const old = (await this.saved()).get(key);
    const $set: Record<string, any> = {};
    if (dto.on !== undefined) $set.on = dto.on;
    if (dto.time) $set.time = dto.time;
    if (dto.date) {
      const [y, m, d] = dto.date.split('-').map(Number);
      const real = new Date(Date.UTC(y, m - 1, d));
      if (real.getUTCDate() !== d) throw new BadRequestException('This day does not exist');
      $set.days = { ...(old?.days ?? {}), [y]: dto.date.slice(5) };
    }
    const words: NonNullable<EventSetting['words']> = { ...(old?.words ?? {}) };
    for (const side of SIDES) {
      const w = dto[side];
      if (!w) continue;
      const base = this.base(e, side);
      if (!base) continue;
      const keep: { title?: string; message?: string } = { ...(words[side] ?? {}) };
      for (const k of ['title', 'message'] as const) {
        const v = w[k]?.trim();
        if (v === undefined) continue;
        // Unchanged or emptied: our own words, also when we improve them later
        if (!v || v === base[k]) delete keep[k]; else keep[k] = v;
      }
      words[side] = keep;
    }
    if (SIDES.some((x) => dto[x])) $set.words = words;
    if (Object.keys($set).length) await this.settings.updateOne({ key }, { $set }, { upsert: true });
    return (await this.list(now)).events.find((x) => x.key === key);
  }

  /** The same message, sent only to the person asking */
  async test(key: string, adminId: string) {
    const e = this.find(key);
    await this.broadcasts.startEvent({ event: e.key, texts: this.texts(e, (await this.saved()).get(key)), until: new Date(Date.now() + 3_600_000), only: adminId });
    return { ok: true };
  }

  // ─── Inside ────────────────────────────────────────────────────────────────

  private find(key: string): EventDay {
    const e = EVENTS.find((x) => x.key === key);
    if (!e) throw new NotFoundException('Event not found');
    return e;
  }
  private async saved(): Promise<Map<string, EventSetting>> {
    return new Map((await this.settings.find({}).lean().exec()).map((s: any) => [s.key, s]));
  }
  private isOn = (e: EventDay, s?: EventSetting) => s?.on ?? !e.off;
  private dayOf = (e: EventDay, s: EventSetting | undefined, year: number) => s?.days?.[year] ?? e.on(year);

  private base(e: EventDay, side: Side): Words | undefined {
    return side === 'fr' ? e.fr : side === 'en' ? e.en : side === 'ownerFr' ? e.owner?.fr : e.owner?.en;
  }
  private texts(e: EventDay, s?: EventSetting): EventTexts {
    const side = (k: Side) => { const b = this.base(e, k); return b && { ...b, ...(s?.words?.[k] ?? {}) }; };
    return { fr: side('fr')!, en: side('en')!, ownerFr: side('ownerFr'), ownerEn: side('ownerEn'), art: e.art };
  }
  private view(e: EventDay, s: EventSetting | undefined, year: number) {
    const { art: _, ...words } = this.texts(e, s);
    return { key: e.key, name: e.name, date: `${year}-${this.dayOf(e, s, year)}`, time: s?.time ?? e.time, on: this.isOn(e, s), ...words };
  }
}
const toMinutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
