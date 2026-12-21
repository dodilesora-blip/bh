// Salle de fête bookings: what a date and slot cost, and which slots can't share a date.
// Plain functions, so the rules are easy to test (see hall-bookings.spec.ts).
import type { EventHallDetails, HallSlot } from '../properties/event-hall';

/** Part of the total paid when the owner accepts; the rest (the balance) before the event */
export const DEPOSIT_SHARE = 0.3;

export interface HallPrice {
  /** The slot's price that day */
  slot: number;
  /** Friday to Sunday extra, already in `total` */
  weekendExtra: number;
  extrasTotal: number;
  total: number;
  /** Paid when the owner accepts */
  deposit: number;
  /** Paid before the event */
  balance: number;
  /** Refundable, paid apart and given back after the event */
  caution: number;
}

/** "YYYY-MM-DD" → day of the week, 0 = Sunday (the date as a calendar day, no time zone) */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Friday, Saturday and Sunday */
export const isWeekend = (date: string) => [5, 6, 0].includes(weekdayOf(date));

/**
 * The price of `slot` on `date`, with the options picked (by name; unknown ones are ignored
 * and returned apart so the caller can refuse them).
 */
export function priceHall(
  hall: EventHallDetails,
  date: string,
  slot: HallSlot,
  extraNames: string[] = [],
): { price: HallPrice; extras: { name: string; price: number }[]; unknownExtras: string[] } {
  const base = hall.slots[slot]?.price ?? 0;
  const weekendExtra = isWeekend(date) ? Math.round((base * (hall.weekendExtraPercent ?? 0)) / 100) : 0;
  const picked = [...new Set(extraNames.map((n) => n.trim()).filter(Boolean))];
  const extras = picked
    .map((name) => hall.extras.find((e) => e.name === name))
    .filter((e): e is { name: string; price: number } => !!e);
  const unknownExtras = picked.filter((name) => !hall.extras.some((e) => e.name === name));
  const extrasTotal = extras.reduce((sum, e) => sum + e.price, 0);
  const total = base + weekendExtra + extrasTotal;
  const deposit = Math.round(total * DEPOSIT_SHARE);
  return {
    price: { slot: base, weekendExtra, extrasTotal, total, deposit, balance: total - deposit, caution: hall.caution ?? 0 },
    extras,
    unknownExtras,
  };
}

/** Two bookings on the same date clash when one takes the whole day, or both take the same slot */
export function slotsClash(a: HallSlot, b: HallSlot): boolean {
  return a === 'full_day' || b === 'full_day' || a === b;
}

/** Today's date in Cameroon (UTC+1, no summer time), as "YYYY-MM-DD" */
export function todayInCameroon(now: Date = new Date()): string {
  return new Date(now.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" plus n days */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
