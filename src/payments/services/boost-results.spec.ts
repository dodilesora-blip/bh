import { Types } from 'mongoose';
import { ListingBoostService } from './listing-boost.service';

describe('results of a boost', () => {
  it('counts a visitor once a day, and only for running boosts', async () => {
    const a = new Types.ObjectId(); const b = new Types.ObjectId();
    const model: any = { distinct: jest.fn(async () => [a]), updateMany: jest.fn(async () => ({})) };
    const s = new ListingBoostService(model, {} as any, {} as any);
    await s.record('clicks', [String(a), String(b), String(a)], '1.1.1.1');
    await s.record('clicks', [String(a)], '1.1.1.1');
    expect(model.updateMany).toHaveBeenCalledTimes(1);
    expect(model.updateMany.mock.calls[0][0].propertyId.$in.map(String)).toEqual([String(a)]);
    await s.record('clicks', [String(a)], '2.2.2.2');
    await s.record('impressions', [String(a)], '1.1.1.1');
    expect(model.updateMany).toHaveBeenCalledTimes(3);
    await s.record('clicks', [{ $ne: null }] as any, 'x');
    await s.record('clicks', 'nope', 'x');
    expect(model.updateMany).toHaveBeenCalledTimes(3);
    expect(model.distinct).toHaveBeenCalledTimes(1);
  });
});
