// Event halls (salles de fête): rented by the day or by time slot, chosen for their capacity
// and equipment. Their details live on the listing in `eventHall`; this file says what they
// can hold, and cleans and checks what the app sends.
import { BadRequestException } from '@nestjs/common';

export const HALL_KINDS = ['party_hall', 'reception_hall', 'outdoor', 'conference'] as const;
export type HallKind = (typeof HALL_KINDS)[number];

export const HALL_SETTINGS = ['indoor', 'outdoor', 'both'] as const;
export type HallSetting = (typeof HALL_SETTINGS)[number];

/** The ways a hall is booked: the whole day, the day part, or the evening */
export const HALL_SLOTS = ['full_day', 'day', 'evening'] as const;
export type HallSlot = (typeof HALL_SLOTS)[number];

export const HALL_EVENT_TYPES = ['wedding', 'dowry', 'birthday', 'baptism', 'meeting', 'wake', 'concert', 'party', 'other'] as const;
export const HALL_EQUIPMENT = [
  'sound', 'lighting', 'ac', 'generator', 'kitchen', 'stage', 'toilets', 'security', 'cleaning',
  'decoration', 'projector', 'wifi', 'dressing_room', 'parking',
] as const;

/**
 * What the guest gets back when they cancel (HoroHouse's team applies it):
 *   flexible – everything up to 7 days before the event, then the deposit is kept
 *   moderate – everything up to 30 days before, then the deposit is kept
 *   strict   – the deposit is kept whenever they cancel
 * The balance and the caution are given back in all three.
 */
export const HALL_CANCELLATIONS = ['flexible', 'moderate', 'strict'] as const;
export type HallCancellation = (typeof HALL_CANCELLATIONS)[number];

export interface HallSlotPrice {
  enabled: boolean;
  /** Price for that slot, in XAF */
  price: number;
  /** "HH:mm" */
  start?: string;
  end?: string;
}

export interface HallExtra {
  name: string;
  price: number;
}

export interface EventHallDetails {
  kind: HallKind;
  /** Guests seated (the capacity shown and searched) */
  seated: number;
  standing?: number;
  area?: number;
  setting: HallSetting;
  parkingSpots?: number;
  eventTypes: string[];
  /** With "other": the events the owner typed (e.g. "Remise de diplômes, séminaires") */
  otherEvents?: string;
  equipment: string[];
  chairs?: number;
  tables?: number;
  slots: Record<HallSlot, HallSlotPrice>;
  /** Extra charged on Fridays to Sundays, in percent (0 = same price) */
  weekendExtraPercent?: number;
  /** Refundable caution (deposit), in XAF */
  caution: number;
  /** Paid options the guest can add (decoration, extra chairs…) */
  extras: HallExtra[];
  musicAllowed: boolean;
  /** Latest end of the event, "HH:mm" */
  endTime?: string;
  alcoholAllowed: boolean;
  outsideCateringAllowed: boolean;
  /** Hours given before the event to set up */
  setupHours?: number;
  /** Days ahead a booking must be made */
  minNoticeDays?: number;
  /** Missing on halls listed before owners were asked */
  cancellationPolicy?: HallCancellation;
}

const DEFAULT_TIMES: Record<HallSlot, { start: string; end: string }> = {
  full_day: { start: '08:00', end: '02:00' },
  day: { start: '08:00', end: '17:00' },
  evening: { start: '18:00', end: '02:00' },
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const num = (v: any, min = 0, max = Number.MAX_SAFE_INTEGER): number | undefined => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : undefined;
};
const pick = <T extends string>(v: any, allowed: readonly T[], fallback: T): T => (allowed.includes(v) ? v : fallback);
const list = (v: any, allowed: readonly string[]): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x) => allowed.includes(x)))] : [];
const time = (v: any): string | undefined => (typeof v === 'string' && HHMM.test(v) ? v : undefined);

/** Keeps only known fields, in the right shape. Throws when the hall can't be listed. */
export function cleanEventHall(raw: any): EventHallDetails {
  if (!raw || typeof raw !== 'object') throw new BadRequestException('An event hall needs its details (eventHall)');

  const slots = {} as Record<HallSlot, HallSlotPrice>;
  for (const s of HALL_SLOTS) {
    const r = raw.slots?.[s] ?? {};
    const price = num(r.price) ?? 0;
    slots[s] = {
      enabled: r.enabled === true && price > 0,
      price,
      start: time(r.start) ?? DEFAULT_TIMES[s].start,
      end: time(r.end) ?? DEFAULT_TIMES[s].end,
    };
  }

  const hall: EventHallDetails = {
    kind: pick(raw.kind, HALL_KINDS, 'party_hall'),
    seated: num(raw.seated, 0, 100_000) ?? 0,
    standing: num(raw.standing, 0, 100_000),
    area: num(raw.area, 0, 1_000_000),
    setting: pick(raw.setting, HALL_SETTINGS, 'indoor'),
    parkingSpots: num(raw.parkingSpots, 0, 10_000),
    eventTypes: list(raw.eventTypes, HALL_EVENT_TYPES),
    otherEvents: undefined,
    equipment: list(raw.equipment, HALL_EQUIPMENT),
    chairs: num(raw.chairs, 0, 100_000),
    tables: num(raw.tables, 0, 10_000),
    slots,
    weekendExtraPercent: num(raw.weekendExtraPercent, 0, 300) ?? 0,
    caution: num(raw.caution) ?? 0,
    extras: Array.isArray(raw.extras)
      ? raw.extras
        .map((e: any) => ({ name: String(e?.name ?? '').trim().slice(0, 60), price: num(e?.price) ?? 0 }))
        .filter((e: HallExtra) => e.name && e.price > 0)
        .slice(0, 20)
      : [],
    musicAllowed: raw.musicAllowed !== false,
    endTime: time(raw.endTime),
    alcoholAllowed: raw.alcoholAllowed !== false,
    outsideCateringAllowed: raw.outsideCateringAllowed !== false,
    setupHours: num(raw.setupHours, 0, 48),
    minNoticeDays: num(raw.minNoticeDays, 0, 365),
  };

  if (HALL_CANCELLATIONS.includes(raw.cancellationPolicy)) hall.cancellationPolicy = raw.cancellationPolicy;

  // Only kept with "other" ticked: plain text, one line, short
  const other = String(raw.otherEvents ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 120);
  if (hall.eventTypes.includes('other') && other) hall.otherEvents = other;
  else delete hall.otherEvents;

  if (hall.seated < 1) throw new BadRequestException('Give how many guests the hall seats');
  if (!HALL_SLOTS.some((s) => hall.slots[s].enabled)) {
    throw new BadRequestException('Give a price for at least one way to book the hall (full day, day or evening)');
  }
  return hall;
}

/** The price shown on cards and searched: the lowest slot price */
export function hallFromPrice(hall: EventHallDetails): number {
  return Math.min(...HALL_SLOTS.filter((s) => hall.slots[s].enabled).map((s) => hall.slots[s].price));
}
