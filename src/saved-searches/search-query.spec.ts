import { Types } from 'mongoose';
import { searchQuery } from './search-query';

describe('what a saved search looks for', () => {
  it('only homes that are online, and never the person’s own', () => {
    const me = new Types.ObjectId().toString();
    const q = searchQuery({}, me);
    expect(q).toMatchObject({ isActive: true, approvalStatus: 'approved' });
    expect(String(q.ownerId.$ne)).toBe(me);
  });

  it('finds a town with or without its accents', () => {
    const [town] = searchQuery({ city: 'yaounde' }).$and;
    const re: RegExp = town.$or[0].city;
    expect(re.test('Yaoundé')).toBe(true);
    expect(re.test('Douala')).toBe(false);
  });

  it('treats typed text as text, not as a pattern', () => {
    const [town] = searchQuery({ city: '.*' }).$and;
    expect(town.$or[0].city.test('Douala')).toBe(false);
  });

  it('ignores filters it does not know', () => {
    const q = searchQuery({ features: ['wifi', 'constructor', { $gt: 1 }], amenities: ['hasPool', 'a.$where'] });
    expect(q.$and).toHaveLength(2);
  });

  it('a hotel is not ruled out by the number of guests', () => {
    expect(JSON.stringify(searchQuery({ guests: 4 }).$and)).toContain('hotel');
  });
});
