import { homeCard } from './home-lists';
import { PropertiesService } from './properties.service';
import { appPhotoUrl } from '../utils/warm-photos';

const listing = (n: number) => ({
  _id: `id${n}`, title: `Home ${n}`, price: 100 + n, listingType: 'short_term', description: 'long text', ownerId: { name: 'X' },
  images: [{ url: 'a.jpg', publicId: 'p' }, { url: 'b.jpg' }], amenities: { bedrooms: 2, bathrooms: 1, hasPool: true }, location: { coordinates: [1, 2] },
});

function make(fail = false) {
  const service: any = Object.create(PropertiesService.prototype);
  service.cache = new Map();
  service.CACHE_TTL_MS = 1000;
  service.readList = jest.fn(async () => { if (fail) throw new Error('down'); return [listing(1)]; });
  return service;
}

describe('the app\'s home lists', () => {
  it('sends only what a card draws, with one photo', () => {
    const card = homeCard(listing(1));
    expect(card).toEqual({ _id: 'id1', title: 'Home 1', price: 101, listingType: 'short_term', images: [{ url: 'a.jpg' }], amenities: { bedrooms: 2, bathrooms: 1 } });
    expect(homeCard({ _id: 'x', images: [] }).images).toEqual([]);
  });

  it('reads the lists once for everyone, and only public listings', async () => {
    const s = make();
    const [a] = await Promise.all([s.getHome({ listingType: 'short_term' }), s.getHome({ listingType: 'short_term' })]);
    expect(s.readList).toHaveBeenCalledTimes(4);
    for (const [query] of s.readList.mock.calls) expect(query).toMatchObject({ isActive: true, approvalStatus: 'approved', listingType: 'short_term' });
    expect(Object.keys(a)).toEqual(['promoted', 'popular', 'new', 'budget']);
    await s.getHome({ listingType: 'rent' });
    expect(s.readList).toHaveBeenCalledTimes(8);
  });

  it('does not keep a failure', async () => {
    const s = make(true);
    await expect(s.getHome({})).rejects.toThrow('down');
    await new Promise((r) => setImmediate(r));
    expect(s.cache.size).toBe(0);
  });

  it('asks Cloudinary for the very links the app uses', () => {
    expect(appPhotoUrl('https://res.cloudinary.com/c/image/upload/v1/horohouse/properties/images/a.jpg', 480))
      .toBe('https://res.cloudinary.com/c/image/upload/e_improve:indoor:60/c_limit,w_480/e_sharpen:40,f_webp,q_auto:eco/v1/horohouse/properties/images/a.jpg');
  });
});
