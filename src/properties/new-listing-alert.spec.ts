// A new listing that waits for HoroHouse's approval alerts the listings team; one an admin
// adds (approved already) doesn't.
import { Types } from 'mongoose';
import { PropertiesService } from './properties.service';
import { ApprovalStatus, ListingType } from './schemas/property.schema';
import { UserRole } from '../users/schemas/user.schema';

function build() {
  const svc: any = Object.create(PropertiesService.prototype);
  svc.logger = { log: () => undefined, error: () => undefined };
  svc.cacheInvalidate = () => undefined;
  svc.generateSlug = () => 'villa';
  svc.generateKeywords = () => [];
  svc.notifications = { notifyAdmins: jest.fn(async () => undefined) };
  // new this.propertyModel(data).save() gives back what was saved, with an id
  svc.propertyModel = function (this: any, data: any) {
    Object.assign(this, data);
    this.save = async () => ({ ...data, _id: new Types.ObjectId() });
  };
  return svc;
}

const listing = { title: 'Villa Akwa', city: 'Douala', listingType: ListingType.RENT, price: 150000 } as any;

describe('new listing alert', () => {
  it('tells the listings team a new listing is waiting', async () => {
    const svc = build();
    const saved = await svc.create(listing, { _id: new Types.ObjectId(), role: UserRole.LANDLORD, name: 'Paul' });
    expect(saved.approvalStatus).toBe(ApprovalStatus.PENDING);
    expect(svc.notifications.notifyAdmins).toHaveBeenCalledTimes(1);
    const [alert] = svc.notifications.notifyAdmins.mock.calls[0];
    expect(alert).toMatchObject({
      title: 'New listing waiting for approval',
      link: '/admin/properties?filter=pending',
      metadata: { kind: 'listing_submitted', propertyId: String(saved._id) },
    });
    expect(alert.message).toBe('"Villa Akwa" (to rent, Douala) by Paul is waiting for approval.');
  });

  it('stays quiet for a listing an admin adds', async () => {
    const svc = build();
    await svc.create(listing, { _id: new Types.ObjectId(), role: UserRole.ADMIN, name: 'Team' });
    expect(svc.notifications.notifyAdmins).not.toHaveBeenCalled();
  });
});
