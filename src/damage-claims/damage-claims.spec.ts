import { Types } from 'mongoose';
import { BookingStatus, PaymentStatus } from '../bookings/schema/booking.schema';
import { DamageStatus } from './damage-claim.schema';
import { claimWindow, DamageClaimsService } from './damage-claims.service';

const DAY = 86_400_000;
const HOST = new Types.ObjectId();
const GUEST = new Types.ObjectId();
const stay = (over: any = {}) => ({
  _id: new Types.ObjectId(), hostId: HOST, guestId: GUEST, propertyId: new Types.ObjectId(),
  status: BookingStatus.COMPLETED, paymentStatus: PaymentStatus.PAID,
  checkIn: new Date(Date.now() - 5 * DAY), checkOut: new Date(Date.now() - 2 * DAY), ...over,
});

function make(booking: any, claim: any = null) {
  let row = claim;
  const claims: any = {
    create: jest.fn(async (d: any) => (row = { _id: new Types.ObjectId(), status: DamageStatus.WAITING_GUEST, ...d })),
    findById: jest.fn(async () => row),
    findOneAndUpdate: jest.fn(async (f: any, u: any) => {
      const ok = typeof f.status === 'string' ? f.status === row.status : f.status.$in.includes(row.status);
      if (!ok || (f.amountDue !== undefined && f.amountDue !== row.amountDue)) return null;
      return (row = { ...row, ...u.$set });
    }),
  };
  const notes: any = { create: jest.fn(async () => undefined), notifyAdmins: jest.fn(async () => undefined) };
  const s = new DamageClaimsService(claims, { findById: jest.fn(async () => booking) } as any, notes);
  return { s, notes, row: () => row };
}
const PHOTO = 'https://res.cloudinary.com/hh/image/upload/v1/horohouse/damage-claims/a.jpg';
const ask = (b: any, over: any = {}) => ({ bookingId: String(b._id), amount: 20_000, description: 'The television screen is broken', photos: [PHOTO], ...over });

describe('asking for damage', () => {
  beforeAll(() => { process.env.CLOUDINARY_CLOUD_NAME = 'hh'; });

  it('runs from the arrival to 14 days after the departure, on a paid stay only', () => {
    expect(claimWindow(stay())!.isOpen).toBe(true);
    expect(claimWindow(stay({ checkOut: new Date(Date.now() - 15 * DAY) }))!.isOpen).toBe(false);
    expect(claimWindow(stay({ paymentStatus: PaymentStatus.UNPAID }))).toBeNull();
    expect(claimWindow(stay({ status: BookingStatus.CANCELLED }))).toBeNull();
  });

  it('only the host of the booking, with a photo sent to us', async () => {
    const b = stay();
    const { s } = make(b);
    await expect(s.create({ _id: GUEST }, ask(b))).rejects.toThrow('Only the host');
    await expect(s.create({ _id: HOST }, ask(b, { photos: ['https://evil.test/a.jpg'] }))).rejects.toThrow('photo');
    await expect(s.create({ _id: HOST }, ask(b, { amount: 9_000_000 }))).rejects.toThrow('between');
    await expect(s.create({ _id: HOST }, ask(b))).resolves.toMatchObject({ amountAsked: 20_000 });
  });

  it('the guest agrees: they owe what was asked, and it is paid once', async () => {
    const b = stay();
    const { s, row } = make(b);
    await s.create({ _id: HOST }, ask(b));
    const id = String(row()._id);
    await expect(s.answer({ _id: HOST }, id, { agree: true })).rejects.toThrow();
    await s.answer({ _id: GUEST }, id, { agree: true });
    expect(row()).toMatchObject({ status: DamageStatus.AWAITING_PAYMENT, amountDue: 20_000 });
    await expect(s.markPaid(id, { amount: 1, checkoutPaymentId: 'p' })).resolves.toMatchObject({ result: 'not_possible' });
    await expect(s.markPaid(id, { amount: 20_000, checkoutPaymentId: 'p1' })).resolves.toEqual({ result: 'activated', hostId: String(HOST) });
    await expect(s.markPaid(id, { amount: 20_000, checkoutPaymentId: 'p1' })).resolves.toMatchObject({ result: 'already_done' });
    await expect(s.markPaid(id, { amount: 20_000, checkoutPaymentId: 'p2' })).resolves.toMatchObject({ result: 'not_possible' });
  });

  it('the guest disagrees: HoroHouse decides, never above what the host asked', async () => {
    const b = stay();
    const { s, row, notes } = make(b);
    await s.create({ _id: HOST }, ask(b));
    const id = String(row()._id);
    await expect(s.answer({ _id: GUEST }, id, { agree: false })).rejects.toThrow('what happened');
    await s.answer({ _id: GUEST }, id, { agree: false, message: 'It was broken already' });
    expect(row().status).toBe(DamageStatus.REVIEW);
    expect(notes.notifyAdmins).toHaveBeenCalledTimes(1);
    const admin = { _id: new Types.ObjectId() };
    await expect(s.decide(admin, id, { amount: 30_000, note: 'x' })).rejects.toThrow('more than');
    await s.decide(admin, id, { amount: 0, note: 'No proof' });
    expect(row().status).toBe(DamageStatus.REJECTED);
    await expect(s.decide(admin, id, { amount: 5_000, note: 'again' })).rejects.toThrow('already');
  });
});
