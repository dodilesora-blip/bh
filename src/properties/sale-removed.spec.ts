// Selling was removed from HoroHouse: no new listing for sale, no listing turned into one,
// old ones stay switched off, and the ones still on are switched off at start-up.
import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { PropertiesService } from './properties.service';
import { ListingType } from './schemas/property.schema';
import { UserRole } from '../users/schemas/user.schema';

const ID = String(new Types.ObjectId());
const OWNER = new Types.ObjectId();
const owner = { _id: OWNER, role: UserRole.LANDLORD } as any;

function build(listingType: ListingType) {
  const svc: any = Object.create(PropertiesService.prototype);
  svc.logger = { log: jest.fn(), error: jest.fn() };
  svc.cacheInvalidate = () => undefined;
  const doc = { ownerId: OWNER, listingType, title: 'Villa', approvalStatus: 'approved' };
  const chain = (value: any) => {
    const q: any = { populate: () => q, select: () => q, lean: () => q, exec: async () => value };
    return q;
  };
  svc.propertyModel = {
    findById: () => chain(doc),
    findByIdAndUpdate: jest.fn(() => chain({ ...doc, _id: ID })),
    updateMany: jest.fn(() => ({ exec: async () => ({ modifiedCount: 3 }) })),
  };
  return svc;
}

describe('selling removed', () => {
  it('refuses a new listing for sale', async () => {
    const svc = build(ListingType.RENT);
    await expect(svc.create({ title: 'Villa', city: 'Douala', listingType: 'sale' } as any, owner)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses turning a listing into one for sale', async () => {
    const svc = build(ListingType.RENT);
    await expect(svc.update(ID, { listingType: 'sale' } as any, owner)).rejects.toBeInstanceOf(BadRequestException);
    expect(svc.propertyModel.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('keeps an old listing for sale switched off', async () => {
    const svc = build(ListingType.SALE);
    await expect(svc.update(ID, { isActive: true }, owner)).rejects.toBeInstanceOf(BadRequestException);
    expect(svc.propertyModel.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('still lets the owner switch it off or edit it', async () => {
    const svc = build(ListingType.SALE);
    await svc.update(ID, { isActive: false }, owner);
    expect(svc.propertyModel.findByIdAndUpdate).toHaveBeenCalled();
  });

  it('switches off the listings for sale still on, at start-up', async () => {
    const svc = build(ListingType.RENT);
    await svc.hideSaleListings();
    expect(svc.propertyModel.updateMany).toHaveBeenCalledWith(
      { listingType: ListingType.SALE, isActive: true },
      { $set: { isActive: false } },
    );
  });
});
