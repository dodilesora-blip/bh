// A home an admin publishes for a host goes online at once, in the host's own account, and the
// host is told. They have nothing to confirm.
import { Types } from 'mongoose';
import { UserRole } from '../users/schemas/user.schema';
import { HostOnboardingService } from './host-onboarding.service';
import { PropertiesService } from './properties.service';

const admin = { _id: new Types.ObjectId(), role: UserRole.ADMIN } as any;
const id = String(new Types.ObjectId());
const chain = (value: any) => {
  const q: any = {};
  for (const k of ['select', 'populate', 'lean']) q[k] = () => q;
  q.exec = async () => value;
  return q;
};

describe('publishing for a host', () => {
  const build = (o: { emailed?: boolean; notice?: boolean; listing?: any } = {}) => {
    const update = jest.fn(async (..._a: any[]) => ({}));
    const create = jest.fn(async (..._a: any[]) => { if (o.notice === false) throw new Error('down'); });
    const svc = new HostOnboardingService(
      { findById: () => chain({ _id: new Types.ObjectId(), name: 'Ana', email: 'a@b.cm', password: 'x' }) } as any,
      { findById: () => chain({ title: 'Villa', awaitingHostConfirmation: true, publishedBy: admin._id, approvalStatus: 'approved', ...o.listing }) } as any,
      {} as any,
      { sendHostListingInviteEmail: async () => o.emailed ?? true } as any,
      { create } as any,
      { update } as any,
    );
    (svc as any).logger = { log: () => undefined, warn: () => undefined };
    return { svc, update, create };
  };

  it('puts it online and tells the host', async () => {
    const { svc, update, create } = build();
    expect(await svc.sendToHost(id, admin)).toEqual({ online: true, notified: true, emailed: true });
    expect(update).toHaveBeenCalledWith(id, { isActive: true }, admin);
    expect((create.mock.calls[0] as any[])[0].title).toBe('Your home is online');
  });

  it('is online even when the host couldn’t be told, and says so', async () => {
    const { svc, update } = build({ emailed: false, notice: false });
    expect(await svc.sendToHost(id, admin)).toEqual({ online: true, notified: false, emailed: false });
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('only tells the host again when it is already online, so one they hid stays hidden', async () => {
    const { svc, update, create } = build({ listing: { awaitingHostConfirmation: false } });
    await svc.sendToHost(id, admin);
    expect(update).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('refuses a listing taken offline, and one the team didn’t set up', async () => {
    await expect(build({ listing: { approvalStatus: 'rejected' } }).svc.sendToHost(id, admin)).rejects.toThrow('Approve it first');
    await expect(build({ listing: { awaitingHostConfirmation: false, publishedBy: null } }).svc.sendToHost(id, admin)).rejects.toThrow('wasn’t set up');
  });

  it('lets an admin switch it on, without noting a confirmation from the host', async () => {
    const svc: any = Object.create(PropertiesService.prototype);
    svc.logger = { log: () => undefined, error: () => undefined };
    svc.cacheInvalidate = () => undefined;
    const write = jest.fn((..._a: any[]) => chain({ _id: id }));
    svc.propertyModel = { findById: () => chain({ ownerId: new Types.ObjectId(), awaitingHostConfirmation: true, approvalStatus: 'approved' }), findByIdAndUpdate: write };
    await svc.update(id, { isActive: true }, admin);
    const set = (write.mock.calls[0] as any[])[1].$set;
    expect(set).toMatchObject({ isActive: true, awaitingHostConfirmation: false });
    expect(set.hostConfirmedAt).toBeUndefined();
  });
});
