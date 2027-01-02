// Homes the team set up for a host: only the host puts them online, and a host who forgets is
// reminded twice before the team is asked to call.
import { Types } from 'mongoose';
import { UserRole } from '../users/schemas/user.schema';
import { HostOnboardingService } from './host-onboarding.service';
import { HostReminderScheduler } from './host-reminder.scheduler';
import { PropertiesService } from './properties.service';

const DAY = 86_400_000;
const NOW = new Date('2027-01-20T09:00:00Z');
const ago = (days: number) => new Date(NOW.getTime() - days * DAY);
const chain = (value: any) => {
  const q: any = {};
  for (const k of ['select', 'populate', 'sort', 'limit', 'lean']) q[k] = () => q;
  q.exec = async () => value;
  return q;
};

describe('reminders to hosts', () => {
  const build = (rows: any[], taken = 1) => {
    const updateOne = jest.fn((..._a: any[]) => ({ exec: async () => ({ modifiedCount: taken }) }));
    const sendToHost = jest.fn(async (..._a: any[]) => ({ notified: true, emailed: true }));
    const notifyAdmins = jest.fn(async (..._a: any[]) => undefined);
    const env: any = { url: 'https://www.horohouse.com' };
    const find = jest.fn(() => chain(rows));
    const s = new HostReminderScheduler({ find, updateOne } as any, { sendToHost } as any, { notifyAdmins } as any, { get: () => env.url } as any);
    return { s, env, find, updateOne, sendToHost, notifyAdmins };
  };
  const home = (x: any) => ({ _id: new Types.ObjectId(), title: 'Villa Akwa', ownerId: { name: 'Ana' }, createdAt: ago(30), ...x });

  it('reminds after 2 days, then 5 days later, then asks the team to call', async () => {
    const a = build([home({ hostToldAt: ago(2) })]);
    expect(await a.s.followUp(NOW)).toBe(1);
    expect(a.sendToHost).toHaveBeenCalledWith(expect.any(String), null, true);

    const b = build([home({ hostToldAt: ago(4), hostFollowUps: 1 })]);
    expect(await b.s.followUp(NOW)).toBe(0);

    const c = build([home({ hostToldAt: ago(5), hostFollowUps: 1 })]);
    expect(await c.s.followUp(NOW)).toBe(1);
    expect(c.sendToHost).toHaveBeenCalledTimes(1);

    const d = build([home({ hostToldAt: ago(3), hostFollowUps: 2 })]);
    expect(await d.s.followUp(NOW)).toBe(1);
    expect(d.sendToHost).not.toHaveBeenCalled();
    expect((d.notifyAdmins.mock.calls[0] as any[])[0].message).toContain('Ana');
  });

  it('waits again when the team has just told the host', async () => {
    const a = build([home({ hostToldAt: ago(1) })]);
    expect(await a.s.followUp(NOW)).toBe(0);
    expect(a.updateOne).not.toHaveBeenCalled();
  });

  it('sends nothing when another server took it', async () => {
    const a = build([home({})], 0);
    expect(await a.s.followUp(NOW)).toBe(0);
    expect(a.sendToHost).not.toHaveBeenCalled();
  });

  it('does nothing on a computer', async () => {
    const a = build([home({})]);
    a.env.url = 'http://localhost:3000';
    await a.s.run();
    expect(a.find).not.toHaveBeenCalled();
  });
});

describe('telling the host', () => {
  const build = (emailed: boolean, listing: any = {}) => {
    const updateOne = jest.fn((..._a: any[]) => ({ exec: async () => ({}) }));
    const save = jest.fn();
    const svc = new HostOnboardingService(
      { findById: () => chain({ _id: new Types.ObjectId(), name: 'Ana', email: 'a@b.cm', password: 'x', save }) } as any,
      { findById: () => chain({ title: 'Villa', awaitingHostConfirmation: true, approvalStatus: 'approved', ...listing }), updateOne } as any,
      {} as any,
      { sendHostListingInviteEmail: async () => emailed } as any,
      { create: async () => { throw new Error('down'); } } as any,
    );
    (svc as any).logger = { log: () => undefined, warn: () => undefined };
    return { svc, updateOne };
  };
  const id = String(new Types.ObjectId());

  it('says so when neither the notification nor the email left', async () => {
    const { svc, updateOne } = build(false);
    expect(await svc.sendToHost(id, {})).toEqual({ notified: false, emailed: false });
    expect(updateOne).not.toHaveBeenCalled();
  });

  it('counts the email alone as told', async () => {
    const { svc, updateOne } = build(true);
    expect(await svc.sendToHost(id, {})).toEqual({ notified: false, emailed: true });
    expect(updateOne).toHaveBeenCalledTimes(1);
  });

  it('refuses a listing that was taken offline', async () => {
    await expect(build(true, { approvalStatus: 'rejected' }).svc.sendToHost(id, {})).rejects.toThrow('Approve it first');
  });
});

describe('approving a home set up for a host', () => {
  const approve = async (awaiting: boolean) => {
    const svc: any = Object.create(PropertiesService.prototype);
    svc.logger = { log: () => undefined, error: () => undefined };
    svc.cacheInvalidate = () => undefined;
    svc.notifications = { create: jest.fn(async () => ({})) };
    svc.hostPlans = { onListingApproved: jest.fn(async () => undefined) };
    const write = jest.fn((..._a: any[]) => chain({ _id: 'x', title: 'Villa', ownerId: new Types.ObjectId() }));
    svc.propertyModel = { findById: () => chain({ awaitingHostConfirmation: awaiting }), findByIdAndUpdate: write };
    await svc.approveProperty('x', { _id: new Types.ObjectId(), role: UserRole.ADMIN });
    return { write, svc };
  };

  it('keeps it hidden until the host publishes it', async () => {
    const { write, svc } = await approve(true);
    expect((write.mock.calls[0] as any[])[1]).toMatchObject({ approvalStatus: 'approved', isActive: false });
    expect(svc.notifications.create.mock.calls[0][0].title).toBe('Your home is ready to publish');
    expect(svc.hostPlans.onListingApproved).not.toHaveBeenCalled();
  });

  it('puts any other listing online as before', async () => {
    const { write, svc } = await approve(false);
    expect((write.mock.calls[0] as any[])[1]).toMatchObject({ isActive: true });
    expect(svc.notifications.create.mock.calls[0][0].title).toBe('Your listing is live');
  });
});
