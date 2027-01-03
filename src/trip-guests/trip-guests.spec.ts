import { Types } from 'mongoose';
import { cleanCode, TripGuestsService } from './trip-guests.service';

const OWNER = new Types.ObjectId();
const booking = (over: any = {}) => ({
  _id: new Types.ObjectId(), guestId: OWNER, propertyId: new Types.ObjectId(), status: 'confirmed', paymentStatus: 'paid',
  guests: { adults: 2, children: 1 }, checkOut: new Date(Date.now() + 5 * 86_400_000), ...over,
});
function make(b: any, people: any[] = []) {
  const share = { _id: new Types.ObjectId(), bookingId: b._id, code: 'ABCDEFGH', people };
  const shares: any = {
    findOne: jest.fn((f: any) => ({ lean: async () => (f.code === share.code ? share : null) })),
    updateOne: jest.fn(async (f: any, u: any) => {
      const last = Number(Object.keys(f).find((k) => /^people\.\d+$/.test(k))!.split('.')[1]);
      if (share.people.length > last) return { modifiedCount: 0 };
      share.people.push(u.$push.people);
      return { modifiedCount: 1 };
    }),
  };
  const s = new TripGuestsService(shares, { findById: jest.fn(async () => b) } as any, {} as any, { create: jest.fn(async () => undefined) } as any);
  return { s, share };
}
const someone = (id = new Types.ObjectId()) => ({ _id: id, name: 'Awa N' }) as any;

describe('sharing a trip', () => {
  it('reads a code however it is typed', () => expect(cleanCode(' abcd-efgh ')).toBe('ABCDEFGH'));

  it('no more people than the stay was booked for, and joining twice counts once', async () => {
    const { s, share } = make(booking());
    const awa = someone();
    await s.join(awa, 'abcd efgh');
    await s.join(awa, 'ABCDEFGH');
    expect(share.people).toHaveLength(1);
    await s.join(someone(), 'ABCDEFGH');
    await expect(s.join(someone(), 'ABCDEFGH')).rejects.toThrow('full');
  });

  it('a wrong code, a cancelled stay and one’s own trip are refused', async () => {
    await expect(make(booking()).s.join(someone(), 'ZZZZZZZZ')).rejects.toThrow('doesn’t work');
    await expect(make(booking({ status: 'cancelled' })).s.join(someone(), 'ABCDEFGH')).rejects.toThrow('doesn’t work');
    await expect(make(booking()).s.join(someone(OWNER), 'ABCDEFGH')).rejects.toThrow('your own');
  });
});
