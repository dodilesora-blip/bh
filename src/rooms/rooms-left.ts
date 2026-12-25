/**
 * How many rooms of one type are still free, night by night. The one count behind
 * "3 rooms left", the calendars and the check made when someone books.
 */

/** A closed period. `units` = only that many rooms (e.g. sold at the desk); without it, all of them. */
export interface RoomBlock { from: Date | string; to: Date | string; units?: number | null }
export interface RoomStay { checkIn: Date | string; checkOut: Date | string }

const DAY = 86_400_000;
const startOfDay = (d: Date | string) => { const x = new Date(d); return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()); };
const key = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Rooms of this type (e.g. 10 "Standard"). Older rooms without the field = 1. */
export function roomCapacity(room: any): number {
  const q = Number(room?.quantity);
  return Number.isFinite(q) && q >= 1 ? Math.floor(q) : 1;
}

/** Does this block close every room of the type? */
export const closesAll = (block: RoomBlock, capacity: number) => !(Number(block.units) > 0) || Number(block.units) >= capacity;

/** Rooms gone per night ("YYYY-MM-DD") between from and to. Nights where nothing is gone are left out. */
export function roomsTaken(blocks: RoomBlock[], stays: RoomStay[], capacity: number, from: Date, to: Date): Map<string, number> {
  const first = startOfDay(from);
  const end = to.getTime();
  const taken = new Map<string, number>();
  const add = (a: number, b: number, n: number) => {
    for (let d = Math.max(a, first); d < Math.min(b, end); d += DAY) taken.set(key(d), (taken.get(key(d)) ?? 0) + n);
  };
  // A stay leaves its check-out day free; a block covers every night it touches
  for (const s of stays) add(startOfDay(s.checkIn), startOfDay(s.checkOut), 1);
  for (const b of blocks) add(startOfDay(b.from), new Date(b.to).getTime(), closesAll(b, capacity) ? capacity : Number(b.units));
  return taken;
}

/** Rooms left on the nights where some are gone; every other night has them all */
export function leftByNight(taken: Map<string, number>, capacity: number): Record<string, number> {
  return Object.fromEntries([...taken.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([night, n]) => [night, Math.max(0, capacity - n)]));
}
