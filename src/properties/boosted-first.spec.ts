import { boostedFirst, usualOrder } from './boosted-first';

/** A tiny stand-in for the database: listings 1..n, already in "newest first" order */
function setup(n: number, boosts: [number, string][], broken = false) {
  const all = Array.from({ length: n }, (_, i) => ({ _id: `p${i + 1}` }));
  const matches = (q: any) => all.filter((p) => (q.$and ?? []).every((c: any) => (c._id?.$in ? c._id.$in.includes(p._id) : c._id?.$nin ? !c._id.$nin.includes(p._id) : true)));
  const chain = (rows: any[]) => { const c: any = { exec: async () => rows }; c.select = c.sort = c.lean = () => c; return c; };
  const find = jest.fn(() => { if (broken) throw new Error('down'); return chain(boosts.map(([i, boostType]) => ({ propertyId: `p${i}`, boostType }))); });
  const model: any = { db: { models: { ListingBoost: { find } } }, find: (q: any) => chain(matches(q)) };
  const read = async (q: any, skip: number, limit: number) => matches(q).slice(skip, skip + limit).map((p) => ({ ...p }));
  const page = async (nr: number, limit: number) => (await boostedFirst(model, { isActive: true }, { sort: {}, skip: (nr - 1) * limit, limit }, read));
  return { page, find };
}
const ids = (rows: any[]) => rows.map((r) => r._id);

describe('boosted listings first', () => {
  it('puts homepage, then featured, then standard boosts before the rest, and marks them', async () => {
    const { page } = setup(6, [[3, 'standard'], [5, 'homepage'], [6, 'featured']]);
    const rows = await page(1, 6);
    expect(ids(rows)).toEqual(['p5', 'p6', 'p3', 'p1', 'p2', 'p4']);
    expect(rows.map((r) => r.boost)).toEqual(['homepage', 'featured', 'standard', undefined, undefined, undefined]);
  });

  it.each([1, 2, 3, 4, 7])('shows every listing once, page after page (%i a page)', async (limit) => {
    const { page } = setup(11, [[4, 'standard'], [9, 'standard'], [11, 'homepage']]);
    const seen: string[] = [];
    for (let n = 1; n <= Math.ceil(11 / limit); n++) seen.push(...ids(await page(n, limit)));
    expect(seen).toEqual(['p11', 'p4', 'p9', 'p1', 'p2', 'p3', 'p5', 'p6', 'p7', 'p8', 'p10']);
  });

  it('a social media boost doesn’t change the order', async () => {
    expect(ids(await setup(3, [[3, 'social_media']]).page(1, 3))).toEqual(['p1', 'p2', 'p3']);
  });

  it('still shows the listings when the boosts can’t be read', async () => {
    expect(ids(await setup(3, [[3, 'standard']], true).page(1, 3))).toEqual(['p1', 'p2', 'p3']);
  });

  it('only asks for boosts running now, once a minute', async () => {
    const { page, find } = setup(3, [[2, 'standard']]);
    await page(1, 3); await page(1, 3);
    expect(find).toHaveBeenCalledTimes(1);
    expect((find.mock.calls as any)[0][0]).toEqual({ status: 'active', startDate: { $lte: expect.any(Date) }, endDate: { $gte: expect.any(Date) } });
  });

  it('leaves an order the visitor picked alone', () => {
    expect([usualOrder(), usualOrder('createdAt', 'desc')]).toEqual([true, true]);
    expect([usualOrder('price', 'asc'), usualOrder('viewsCount', 'desc'), usualOrder('createdAt', 'asc')]).toEqual([false, false, false]);
  });
});
