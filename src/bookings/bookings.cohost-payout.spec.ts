// A co-host runs the stay, not the money: the lists must not send them the owner's payout.
import { Types } from 'mongoose';
import { BookingsService } from './bookings.service';
import { UserRole } from '../users/schemas/user.schema';

const ME = new Types.ObjectId();
const OTHER = new Types.ObjectId();
const doc = (hostId: any) => {
  const data = { hostId: { _id: hostId, name: 'Host' }, payout: { status: 'held', amount: 90000 } };
  return { ...data, toObject: () => ({ ...data }) };
};

function build(hosts: any[], coHosted: any[] = [new Types.ObjectId()]) {
  const svc: any = Object.create(BookingsService.prototype);
  svc.coHosts = { propertyIdsFor: async () => coHosted };
  svc.paginateBookings = async () => ({ bookings: hosts.map(doc), total: hosts.length, page: 1, totalPages: 1 });
  svc.assertCanManageProperty = async () => undefined;
  return svc;
}

it('my bookings keep my payout, and co-hosted ones lose the owner’s', async () => {
  const res = await build([ME, OTHER]).getHostBookings(String(ME), {});
  expect(res.total).toBe(2);
  expect(res.bookings[0].payout.amount).toBe(90000);
  expect(res.bookings[1].payout).toBeUndefined();
  expect(res.bookings[1].viewerIsCoHost).toBe(true);
});

it('one property’s bookings: hidden from a co-host, kept for the owner and an admin', async () => {
  const list = (host: any, role: UserRole) => build([host]).getPropertyBookings(String(new Types.ObjectId()), {}, { _id: ME, role });
  expect((await list(OTHER, UserRole.HOST)).bookings[0].payout).toBeUndefined();
  expect((await list(ME, UserRole.HOST)).bookings[0].payout.amount).toBe(90000);
  expect((await list(OTHER, UserRole.ADMIN)).bookings[0].payout.amount).toBe(90000);
});
