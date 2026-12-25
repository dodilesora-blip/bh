import { Types } from 'mongoose';
import { PropertiesService } from '../properties/properties.service';
import { TrustService } from '../trust/trust.service';

// The routes let team members in: the services behind them have to agree
const ME = new Types.ObjectId();
const OTHER = new Types.ObjectId();
const team = (area: string) => ({ _id: ME, role: 'registered_user', staffPermissions: [area] }) as any;

function listings(ownerId: Types.ObjectId) {
  const s: any = Object.create(PropertiesService.prototype);
  s.logger = { log: () => undefined };
  s.cacheInvalidate = () => undefined;
  s.notifyReviewDecision = jest.fn();
  const q = (v: any) => { const o: any = { select: () => o, populate: () => o, lean: () => o, exec: async () => v }; return o; };
  s.propertyModel = { findById: () => q({ ownerId }), findByIdAndUpdate: jest.fn(() => q({})) };
  return s;
}
const id = String(new Types.ObjectId());

describe('what a team member may decide', () => {
  it('with "listings": approve, refuse and feature a listing', async () => {
    const s = listings(OTHER);
    await s.approveProperty(id, team('listings'));
    await s.rejectProperty(id, 'Photos', team('listings'));
    await s.setBadge(id, { isFeatured: true }, team('listings'));
    expect(s.propertyModel.findByIdAndUpdate).toHaveBeenCalledTimes(3);
  });

  it('not without it, and never their own listing', async () => {
    await expect(listings(OTHER).approveProperty(id, team('support'))).rejects.toThrow('Listings');
    await expect(listings(ME).approveProperty(id, team('listings'))).rejects.toThrow('your own listing');
    await expect(listings(ME).setBadge(id, { isVerified: true }, team('listings'))).rejects.toThrow('your own listing');
    await expect(listings(ME).approveProperty(id, { _id: ME, role: 'admin' })).resolves.toBeDefined();
  });

  it('identity papers: with "verification", but not their own', async () => {
    const s: any = Object.create(TrustService.prototype);
    s.userModel = { findById: () => { throw new Error('went on'); } };
    await expect(s.review(id, true, undefined, team('listings'))).rejects.toThrow('Verification');
    await expect(s.review(String(ME), true, undefined, team('verification'))).rejects.toThrow('your own papers');
    await expect(s.review(id, true, undefined, team('verification'))).rejects.toThrow('went on');
  });
});
