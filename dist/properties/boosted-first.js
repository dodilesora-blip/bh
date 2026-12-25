"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usualOrder = void 0;
exports.boostedFirst = boostedFirst;
const RANK = { homepage: 3, featured: 2, top: 1, highlight: 1, standard: 1 };
const MINUTE = 60_000;
const kept = new WeakMap();
function boostsNow(listings) {
    const boosts = listings.db?.models?.ListingBoost;
    if (!boosts)
        return Promise.resolve(new Map());
    const last = kept.get(boosts);
    if (last && Date.now() - last.at < MINUTE)
        return last.boosts;
    const now = new Date();
    const read = async () => boosts.find({ status: 'active', startDate: { $lte: now }, endDate: { $gte: now } }).select('propertyId boostType').lean().exec();
    const asked = read().then((rows) => {
        const out = new Map();
        for (const r of rows) {
            const rank = RANK[r.boostType] ?? 0;
            const key = String(r.propertyId);
            if (rank > (out.get(key)?.rank ?? 0))
                out.set(key, { type: r.boostType, rank, id: r.propertyId });
        }
        return out;
    }).catch(() => new Map());
    kept.set(boosts, { at: Date.now(), boosts: asked });
    return asked;
}
const and = (query, more) => ({ ...query, $and: [...(query.$and ?? []), more] });
async function boostedFirst(listings, query, at, read) {
    const boosts = await boostsNow(listings);
    if (!boosts.size)
        return read(query, at.skip, at.limit);
    const ids = [...boosts.values()].map((b) => b.id);
    const found = await listings.find(and(query, { _id: { $in: ids } })).select('_id').sort(at.sort).lean().exec();
    if (!found.length)
        return read(query, at.skip, at.limit);
    const rankOf = (id) => boosts.get(String(id))?.rank ?? 0;
    const first = found.map((f) => f._id).sort((a, b) => rankOf(b) - rankOf(a));
    const top = first.slice(at.skip, at.skip + at.limit);
    const room = at.limit - top.length;
    const [boosted, rest] = await Promise.all([
        top.length ? read(and(query, { _id: { $in: top } }), 0, top.length) : Promise.resolve([]),
        room > 0 ? read(and(query, { _id: { $nin: first } }), Math.max(0, at.skip - first.length), room) : Promise.resolve([]),
    ]);
    const byId = new Map(boosted.map((p) => [String(p._id), p]));
    return [
        ...top.flatMap((id) => { const p = byId.get(String(id)); return p ? [{ ...(typeof p.toJSON === 'function' ? p.toJSON() : p), boost: boosts.get(String(id)).type }] : []; }),
        ...rest,
    ];
}
const usualOrder = (sortBy, sortOrder) => (!sortBy || sortBy === 'createdAt') && sortOrder !== 'asc';
exports.usualOrder = usualOrder;
//# sourceMappingURL=boosted-first.js.map