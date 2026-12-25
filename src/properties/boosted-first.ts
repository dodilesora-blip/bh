import type { Model } from 'mongoose';

/** What a paid boost buys in lists: homepage before featured, featured before standard. "Social media" is about posts, not lists. */
const RANK: Record<string, number> = { homepage: 3, featured: 2, top: 1, highlight: 1, standard: 1 };
const MINUTE = 60_000;

type Boosts = Map<string, { type: string; rank: number; id: any }>;
const kept = new WeakMap<object, { at: number; boosts: Promise<Boosts> }>();

/** The listings boosted right now, read at most once a minute. A failure means no boosts, never no listings. */
function boostsNow(listings: Model<any>): Promise<Boosts> {
  const boosts = listings.db?.models?.ListingBoost;
  if (!boosts) return Promise.resolve(new Map());
  const last = kept.get(boosts);
  if (last && Date.now() - last.at < MINUTE) return last.boosts;
  const now = new Date();
  const read = async (): Promise<any[]> =>
    boosts.find({ status: 'active', startDate: { $lte: now }, endDate: { $gte: now } }).select('propertyId boostType').lean().exec();
  const asked: Promise<Boosts> = read().then((rows) => {
    const out: Boosts = new Map();
    for (const r of rows) {
      const rank = RANK[r.boostType] ?? 0;
      const key = String(r.propertyId);
      if (rank > (out.get(key)?.rank ?? 0)) out.set(key, { type: r.boostType, rank, id: r.propertyId });
    }
    return out;
  }).catch((): Boosts => new Map());
  kept.set(boosts, { at: Date.now(), boosts: asked });
  return asked;
}

const and = (query: any, more: any) => ({ ...query, $and: [...(query.$and ?? []), more] });

/**
 * One page of a list with the boosted listings that match it at the very top, then the rest in the
 * asked order. Page after page, each listing shows once. `read` runs the caller's own query; each
 * boosted listing it gives back is marked with `boost`.
 */
export async function boostedFirst(
  listings: Model<any>,
  query: any,
  at: { sort: any; skip: number; limit: number },
  read: (query: any, skip: number, limit: number) => Promise<any[]>,
): Promise<any[]> {
  const boosts = await boostsNow(listings);
  if (!boosts.size) return read(query, at.skip, at.limit);

  const ids = [...boosts.values()].map((b) => b.id);
  const found: any[] = await listings.find(and(query, { _id: { $in: ids } })).select('_id').sort(at.sort).lean().exec();
  if (!found.length) return read(query, at.skip, at.limit);
  const rankOf = (id: any) => boosts.get(String(id))?.rank ?? 0;
  // The sort is stable: two boosts of the same kind keep the asked order
  const first = found.map((f) => f._id).sort((a, b) => rankOf(b) - rankOf(a));

  const top = first.slice(at.skip, at.skip + at.limit);
  const room = at.limit - top.length;
  const [boosted, rest]: any[][] = await Promise.all([
    top.length ? read(and(query, { _id: { $in: top } }), 0, top.length) : Promise.resolve([]),
    room > 0 ? read(and(query, { _id: { $nin: first } }), Math.max(0, at.skip - first.length), room) : Promise.resolve([]),
  ]);
  const byId = new Map(boosted.map((p) => [String(p._id), p]));
  return [
    ...top.flatMap((id) => { const p = byId.get(String(id)); return p ? [{ ...(typeof p.toJSON === 'function' ? p.toJSON() : p), boost: boosts.get(String(id))!.type }] : []; }),
    ...rest,
  ];
}

/** Boosts change the usual order (newest first), not one the visitor picked, such as the lowest price */
export const usualOrder = (sortBy?: string, sortOrder?: string) => (!sortBy || sortBy === 'createdAt') && sortOrder !== 'asc';
