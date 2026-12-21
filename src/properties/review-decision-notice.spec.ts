// When HoroHouse approves or refuses a listing, its owner (and its agent) hear about it in the
// app and on their phone, in their language, and the decision never fails because of it.
import { Types } from 'mongoose';
import { PropertiesService } from './properties.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { UserRole } from '../users/schemas/user.schema';

const ID = new Types.ObjectId();
const OWNER = new Types.ObjectId();
const AGENT = new Types.ObjectId();
const admin = { _id: new Types.ObjectId(), role: UserRole.ADMIN } as any;

function build(listing: any, create = jest.fn(async () => ({}))) {
  const svc: any = Object.create(PropertiesService.prototype);
  svc.logger = { log: () => undefined, error: jest.fn() };
  svc.cacheInvalidate = () => undefined;
  svc.notifications = { create };
  const chain = (value: any) => {
    const q: any = { populate: () => q, select: () => q, lean: () => q, exec: async () => value };
    return q;
  };
  svc.propertyModel = {
    findById: () => chain({ _id: ID }),
    findByIdAndUpdate: () => chain(listing),
  };
  return { svc, create };
}

/** Lets the notices (sent without waiting) go out */
const settle = () => new Promise((r) => setImmediate(r));

describe('listing review notices', () => {
  it('tells the owner their listing is live, with a link to it', async () => {
    const { svc, create } = build({ _id: ID, title: 'Villa Akwa', ownerId: { _id: OWNER } });
    await svc.approveProperty(String(ID), admin);
    await settle();
    expect(create).toHaveBeenCalledTimes(1);
    const [dto, fr] = create.mock.calls[0] as any[];
    expect(dto).toMatchObject({
      userId: String(OWNER),
      type: NotificationType.PROPERTY_UPDATE,
      title: 'Your listing is live',
      link: `/property/${ID}`,
      metadata: { propertyId: String(ID), kind: 'listing_approved' },
    });
    expect(dto.message).toContain('Villa Akwa');
    expect(fr.title).toBe('Votre annonce est en ligne');
  });

  it('gives the reason when it is refused, to the owner and the agent', async () => {
    const { svc, create } = build({ _id: ID, title: 'Villa Akwa', ownerId: OWNER, agentId: AGENT });
    await svc.rejectProperty(String(ID), 'Photos of another house', admin);
    await settle();
    expect(create.mock.calls.map((c: any[]) => c[0].userId).sort()).toEqual([String(OWNER), String(AGENT)].sort());
    const [dto, fr] = create.mock.calls[0] as any[];
    expect(dto.title).toBe('Your listing wasn’t approved');
    expect(dto.message).toContain('Photos of another house');
    expect(dto.metadata).toMatchObject({ kind: 'listing_rejected', reason: 'Photos of another house' });
    expect(fr.message).toContain('Photos of another house');
  });

  it('sends one notice when the owner is also the agent', async () => {
    const { svc, create } = build({ _id: ID, title: 'Villa', ownerId: OWNER, agentId: OWNER });
    await svc.rejectProperty(String(ID), undefined, admin);
    await settle();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('still approves when the notice fails', async () => {
    const failing = jest.fn(async () => { throw new Error('push down'); });
    const { svc } = build({ _id: ID, title: 'Villa', ownerId: OWNER }, failing);
    await expect(svc.approveProperty(String(ID), admin)).resolves.toBeTruthy();
    await settle();
    expect(svc.logger.error).toHaveBeenCalled();
  });
});
