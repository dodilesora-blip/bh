// Details of a place to stay that the app sends inside `amenities`, and the names of its photos:
// only known values, in the right shape, are kept.

/** What guests have for themselves */
export const SPACE_TYPES = ['entire', 'private', 'shared'] as const;
export type SpaceType = (typeof SPACE_TYPES)[number];

export const SLEEPING_BEDS = ['king', 'queen', 'double', 'single', 'bunk', 'sofa'] as const;
export type SleepingBed = (typeof SLEEPING_BEDS)[number];

/** One bedroom: how many beds of each kind (an empty list: not said) */
export interface SleepingRoom { beds: { type: SleepingBed; count: number }[] }

export const MAX_CAPTION = 60;

function cleanSleeping(raw: unknown): SleepingRoom[] {
  if (!Array.isArray(raw)) return [];
  const rooms = raw.slice(0, 20).map((room: any) => {
    const counts = new Map<SleepingBed, number>();
    for (const bed of Array.isArray(room?.beds) ? room.beds.slice(0, 20) : []) {
      const count = Math.round(Number(bed?.count));
      if (!SLEEPING_BEDS.includes(bed?.type) || !(count > 0)) continue;
      counts.set(bed.type, Math.min(20, (counts.get(bed.type) ?? 0) + count));
    }
    return { beds: SLEEPING_BEDS.filter((type) => counts.has(type)).map((type) => ({ type, count: counts.get(type)! })) };
  });
  return rooms.some((r) => r.beds.length) ? rooms : [];
}

/** The amenities as sent, with the kind of space and the beds per bedroom checked */
export function cleanAmenities<T>(raw: T): T {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const out: any = { ...raw };
  if ('spaceType' in out && !SPACE_TYPES.includes(out.spaceType)) delete out.spaceType;
  if ('sleeping' in out) out.sleeping = cleanSleeping(out.sleeping);
  return out;
}

/** A photo's name: plain text on one line */
export const cleanCaption = (raw: unknown): string =>
  (typeof raw === 'string' ? raw : '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_CAPTION);

/** The photo with the name sent for it; without one in what was sent, it keeps its own */
export function withCaption(photo: any, sent: any): any {
  if (sent?.caption === undefined) return photo;
  const { caption: _old, ...rest } = photo;
  const caption = cleanCaption(sent.caption);
  return caption ? { ...rest, caption } : rest;
}
