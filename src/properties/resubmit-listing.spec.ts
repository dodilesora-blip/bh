// A refused listing that its owner edits goes back to HoroHouse to be checked again, and only
// HoroHouse can mark a listing verified or featured.
import { Types } from 'mongoose';
import { PropertiesService } from './properties.service';
import { ApprovalStatus, ListingType } from './schemas/property.schema';
import { UserRole } from '../users/schemas/user.schema';

const ID = String(new Types.ObjectId());
const OWNER = new Types.ObjectId();

function build(approvalStatus: ApprovalStatus) {
  const calls: { update?: any } = {};
  const svc: any = Object.create(PropertiesService.prototype);
  svc.logger = { log: () => undefined, error: () => undefined };
  svc.cacheInvalidate = () => undefined;
  svc.notifications = { notifyAdmins: jest.fn(async () => undefined) };
  const doc = { ownerId: OWNER, listingType: ListingType.RENT, title: 'Villa', approvalStatus };
  const chain = (value: any) => {
    const q: any = { populate: () => q, select: () => q, lean: () => q, exec: async () => value };
    return q;
  };
  svc.propertyModel = {
    findById: () => chain(doc),
    findByIdAndUpdate: jest.fn((_id: any, u: any) => {
      calls.update = u;
      return chain({ ...doc, _id: ID });
    }),
  };
  return { svc, calls };
}

const owner = { _id: OWNER, role: UserRole.LANDLORD } as any;
const admin = { _id: new Types.ObjectId(), role: UserRole.ADMIN } as any;

describe('editing a listing', () => {
  it('sends a refused listing back for review when its owner edits it', async () => {
    const { svc, calls } = build(ApprovalStatus.REJECTED);
    await svc.update(ID, { description: 'New photos and a clearer address' }, owner);
    expect(calls.update.$set.approvalStatus).toBe(ApprovalStatus.PENDING);
    expect(calls.update.$unset).toEqual({ rejectionReason: '' });
  });

  it('tells the listings team it is waiting again', async () => {
    const { svc } = build(ApprovalStatus.REJECTED);
    await svc.update(ID, { description: 'New photos' }, { ...owner, name: 'Paul' });
    expect(svc.notifications.notifyAdmins).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Listing sent back for review',
        link: '/admin/properties?filter=pending',
        metadata: { kind: 'listing_resubmitted', propertyId: ID },
      }),
    );
    const [{ message }] = svc.notifications.notifyAdmins.mock.calls[0];
    expect(message).toContain('Villa');
    expect(message).toContain('Paul');
  });

  it('doesn’t alert admins for ordinary edits or their own', async () => {
    const approved = build(ApprovalStatus.APPROVED);
    await approved.svc.update(ID, { description: 'x' }, owner);
    const byAdmin = build(ApprovalStatus.REJECTED);
    await byAdmin.svc.update(ID, { description: 'x' }, admin);
    expect(approved.svc.notifications.notifyAdmins).not.toHaveBeenCalled();
    expect(byAdmin.svc.notifications.notifyAdmins).not.toHaveBeenCalled();
  });

  it('leaves an approved listing approved', async () => {
    const { svc, calls } = build(ApprovalStatus.APPROVED);
    await svc.update(ID, { description: 'A small fix' }, owner);
    expect(calls.update.$set.approvalStatus).toBeUndefined();
    expect(calls.update.$unset).toBeUndefined();
  });

  it('an admin editing a refused listing doesn’t approve or resubmit it', async () => {
    const { svc, calls } = build(ApprovalStatus.REJECTED);
    await svc.update(ID, { description: 'Typo' }, admin);
    expect(calls.update.$set.approvalStatus).toBeUndefined();
  });

  it('owners can’t mark their own listing verified or featured', async () => {
    const { svc, calls } = build(ApprovalStatus.APPROVED);
    await svc.update(ID, { description: 'x', isVerified: true, isFeatured: true }, owner);
    expect(calls.update.$set.isVerified).toBeUndefined();
    expect(calls.update.$set.isFeatured).toBeUndefined();
  });

  it('admins still can', async () => {
    const { svc, calls } = build(ApprovalStatus.APPROVED);
    await svc.update(ID, { isFeatured: true }, admin);
    expect(calls.update.$set.isFeatured).toBe(true);
  });
});
