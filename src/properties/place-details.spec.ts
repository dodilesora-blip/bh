// What a host says about the space, the beds, the photos and a hall's cancellation is kept.
import { Types } from 'mongoose';
import { cleanEventHall } from './event-hall';
import { cleanAmenities, withCaption } from './place-details';
import { PropertiesService } from './properties.service';
import { ApprovalStatus, ListingType } from './schemas/property.schema';
import { UserRole } from '../users/schemas/user.schema';

const OWNER = new Types.ObjectId();
const owner = { _id: OWNER, role: UserRole.HOST } as any;
const HALL = { kind: 'party_hall', seated: 100, slots: { full_day: { enabled: true, price: 200000 } } };

async function update(doc: any, dto: any): Promise<any> {
  const svc: any = Object.create(PropertiesService.prototype);
  svc.logger = { log: () => undefined, error: () => undefined };
  svc.cacheInvalidate = () => undefined;
  let sent: any;
  const chain = (value: any) => {
    const q: any = { populate: () => q, select: () => q, lean: () => q, exec: async () => value };
    return q;
  };
  const full = { ownerId: OWNER, listingType: ListingType.SHORT_TERM, title: 'Villa', approvalStatus: ApprovalStatus.APPROVED, ...doc };
  svc.propertyModel = { findById: () => chain(full), findByIdAndUpdate: (_id: any, u: any) => { sent = u.$set; return chain(full); } };
  await svc.update(String(new Types.ObjectId()), dto, owner);
  return sent;
}

describe('the space and its beds', () => {
  it('keeps known values and drops the rest', () => {
    const a: any = cleanAmenities({
      hasPool: true, spaceType: 'private',
      sleeping: [{ beds: [{ type: 'single', count: 1 }, { type: 'double', count: 1 }, { type: 'single', count: 1 }, { type: 'boat', count: 2 }, { type: 'king', count: 0 }] }, { beds: [] }],
    });
    expect(a).toEqual({ hasPool: true, spaceType: 'private', sleeping: [{ beds: [{ type: 'double', count: 1 }, { type: 'single', count: 2 }] }, { beds: [] }] });
  });

  it('ignores an unknown space, and beds that say nothing', () => {
    expect(cleanAmenities({ spaceType: 'castle', sleeping: [{ beds: [] }] })).toEqual({ sleeping: [] });
    expect(cleanAmenities({ hasGym: true })).toEqual({ hasGym: true });
  });

  it('saves them without touching the other amenities', async () => {
    const set = await update({ amenities: { hasPool: true } }, { amenities: { spaceType: 'shared' } });
    expect(set['amenities.spaceType']).toBe('shared');
    expect(set).not.toHaveProperty('amenities');
  });
});

describe('photo names', () => {
  const photo = { url: 'u', publicId: 'a', caption: 'Kitchen' };
  it('sets, keeps and removes a name', () => {
    expect(withCaption(photo, { caption: '  Living <b>\n room ' }).caption).toBe('Living b room');
    expect(withCaption(photo, {}).caption).toBe('Kitchen');
    expect(withCaption(photo, { caption: '' })).toEqual({ url: 'u', publicId: 'a' });
  });

  it('names and reorders without changing the photo itself', async () => {
    const set = await update(
      { images: [photo, { url: 'v', publicId: 'b' }] },
      { images: [{ publicId: 'b', caption: 'Bedroom', url: 'https://elsewhere' }, { publicId: 'b' }, { publicId: 'a' }] },
    );
    expect(set.images).toEqual([{ url: 'v', publicId: 'b', caption: 'Bedroom' }, photo]);
  });
});

describe('a hall’s cancellation rule', () => {
  it('is kept when known', () => {
    expect(cleanEventHall({ ...HALL, cancellationPolicy: 'strict' }).cancellationPolicy).toBe('strict');
    expect(cleanEventHall({ ...HALL, cancellationPolicy: 'x' })).not.toHaveProperty('cancellationPolicy');
  });

  it('stays when an older app or the website saves the hall without it', async () => {
    const doc = { listingType: ListingType.EVENT_HALL, eventHall: { ...HALL, cancellationPolicy: 'flexible' } };
    expect((await update(doc, { eventHall: HALL })).eventHall.cancellationPolicy).toBe('flexible');
    expect((await update(doc, { eventHall: { ...HALL, cancellationPolicy: 'strict' } })).eventHall.cancellationPolicy).toBe('strict');
  });
});
