import { ListingBoostService } from './listing-boost.service';

/** The "featured" badge during and after paid boosts */
function setup(opts: { featured: boolean; other?: any; running?: boolean }) {
  const listing = { isFeatured: opts.featured };
  const chain = (v: any) => { const c: any = { exec: async () => v }; c.select = c.lean = () => c; return c; };
  const boosts: any = {
    findOne: () => chain(opts.other ?? null),
    updateOne: jest.fn(async () => ({})),
    exists: jest.fn(async () => (opts.running ? { _id: 'b2' } : null)),
  };
  const listings: any = { findByIdAndUpdate: jest.fn((_id: string, set: any) => { const old = { ...listing }; Object.assign(listing, set); return chain(old); }) };
  const service: any = new ListingBoostService(boosts, {} as any, listings);
  return { service, boosts, listing };
}
const boost = (more = {}) => ({ _id: 'b1', propertyId: 'p1', boostType: 'homepage', ...more });

describe('featured badge and boosts', () => {
  it('goes on with the boost and off when it ends', async () => {
    const { service, boosts, listing } = setup({ featured: false });
    await service.feature(boost());
    expect(listing.isFeatured).toBe(true);
    expect(boosts.updateOne).not.toHaveBeenCalled();
    await service.unfeature(boost());
    expect(listing.isFeatured).toBe(false);
  });

  it('stays when HoroHouse had featured the listing itself', async () => {
    const { service, boosts, listing } = setup({ featured: true });
    await service.feature(boost());
    expect(boosts.updateOne).toHaveBeenCalledWith({ _id: 'b1' }, { $set: { keepFeatured: true } });
    await service.unfeature(boost({ keepFeatured: true }));
    expect(listing.isFeatured).toBe(true);
  });

  it('a boost renewed before the hourly check isn’t taken for HoroHouse’s choice', async () => {
    const { service, boosts } = setup({ featured: true, other: { keepFeatured: false } });
    await service.feature(boost());
    expect(boosts.updateOne).not.toHaveBeenCalled();
  });

  it('stays while another boost is running', async () => {
    const { service, listing } = setup({ featured: true, running: true });
    await service.unfeature(boost());
    expect(listing.isFeatured).toBe(true);
  });
});
