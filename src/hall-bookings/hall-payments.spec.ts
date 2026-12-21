// Paying a salle de fête: what can be paid when, the owner's share (10 % commission, held
// until the day after the event), the caution kept by HoroHouse, and no in-app cancel once paid.
import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { HallBookingsService } from './hall-bookings.service';
import { HallBookingStatus } from './hall-booking.schema';
import { addDays, todayInCameroon } from './hall-pricing';

const GUEST = new Types.ObjectId();
const HOST = new Types.ObjectId();
const ID = new Types.ObjectId();
const future = addDays(todayInCameroon(), 20);

function build(booking: any) {
  const svc: any = Object.create(HallBookingsService.prototype);
  svc.logger = { log: jest.fn(), error: jest.fn() };
  svc.notifications = { create: jest.fn(async () => ({})) };
  svc.wallet = { holdFunds: jest.fn(async () => undefined), releaseHeldFunds: jest.fn(async () => undefined) };
  let doc = { _id: ID, guestId: GUEST, hostId: HOST, propertyId: new Types.ObjectId(), date: future, slot: 'evening', payments: {}, hostHeld: 0, ...booking };
  const chain = (v: any) => { const q: any = { select: () => q, lean: () => q, limit: () => q, exec: async () => v }; return q; };
  svc.properties = { findById: () => chain({ title: 'Salle Les Palmiers' }) };
  svc.bookings = {
    findById: () => chain(doc),
    find: () => chain([doc]),
    findOneAndUpdate: jest.fn((_f: any, u: any) => {
      if (u.$set) for (const [k, v] of Object.entries(u.$set)) {
        const parts = k.split('.');
        if (parts.length === 2) doc = { ...doc, [parts[0]]: { ...(doc as any)[parts[0]], [parts[1]]: v } };
        else doc = { ...doc, [k]: v };
      }
      if (u.$inc?.hostHeld) doc = { ...doc, hostHeld: doc.hostHeld + u.$inc.hostHeld };
      return chain(doc);
    }),
    findByIdAndUpdate: jest.fn(() => chain(doc)),
    updateOne: jest.fn(() => ({ exec: async () => ({}) })),
  };
  return { svc, get: () => doc };
}

const price = { total: 200000, deposit: 60000, balance: 140000, caution: 50000 };

describe('paying a hall', () => {
  it('the deposit is payable once accepted; the balance only after the deposit', async () => {
    const { svc } = build({ status: HallBookingStatus.ACCEPTED, price });
    await expect(svc.payable(String(ID), 'deposit', String(GUEST))).resolves.toMatchObject({ amount: 60000 });
    await expect(svc.payable(String(ID), 'balance', String(GUEST))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('nothing is payable before the owner accepts, nor by someone else', async () => {
    const { svc } = build({ status: HallBookingStatus.REQUESTED, price });
    await expect(svc.payable(String(ID), 'deposit', String(GUEST))).rejects.toBeInstanceOf(BadRequestException);
    const accepted = build({ status: HallBookingStatus.ACCEPTED, price });
    await expect(accepted.svc.payable(String(ID), 'deposit', String(HOST))).rejects.toThrow('Only the guest');
  });

  it('a paid deposit holds 90 % for the owner and tells them', async () => {
    const { svc, get } = build({ status: HallBookingStatus.ACCEPTED, price });
    await expect(svc.markPaid(String(ID), 'deposit', { amount: 60000, checkoutPaymentId: 'cp1' })).resolves.toBe('activated');
    expect(svc.wallet.holdFunds).toHaveBeenCalledWith(String(HOST), 54000);
    expect(get().payments.deposit).toMatchObject({ amount: 60000, hostShare: 54000, platformFee: 6000 });
    expect(svc.notifications.create).toHaveBeenCalled();
  });

  it('the caution stays with HoroHouse: nothing held for the owner', async () => {
    const { svc, get } = build({ status: HallBookingStatus.ACCEPTED, price });
    await svc.markPaid(String(ID), 'caution', { amount: 50000, checkoutPaymentId: 'cp2' });
    expect(svc.wallet.holdFunds).not.toHaveBeenCalled();
    expect(get().cautionState).toBe('held');
  });

  it('the same payment twice counts once', async () => {
    const { svc } = build({ status: HallBookingStatus.ACCEPTED, price, payments: { deposit: { checkoutPaymentId: 'cp1' } } });
    await expect(svc.markPaid(String(ID), 'deposit', { amount: 60000, checkoutPaymentId: 'cp1' })).resolves.toBe('already_done');
  });

  it('a cancelled booking can’t take a payment (checkout flags it for a refund)', async () => {
    const { svc } = build({ status: HallBookingStatus.CANCELLED, price });
    await expect(svc.markPaid(String(ID), 'deposit', { amount: 60000, checkoutPaymentId: 'cp3' })).resolves.toBe('not_possible');
  });

  it('once paid, guest and owner can’t cancel in the app', async () => {
    const { svc } = build({ status: HallBookingStatus.ACCEPTED, price, payments: { deposit: { amount: 60000 } } });
    await expect(svc.cancel(String(ID), undefined, { _id: GUEST, role: 'registered_user' })).rejects.toThrow('Contact HoroHouse support');
  });

  it('the day after the event, the held money is released and the booking is done', async () => {
    const { svc, get } = build({ status: HallBookingStatus.ACCEPTED, price, date: addDays(todayInCameroon(), -1), hostHeld: 180000 });
    await expect(svc.releasePastEvents()).resolves.toBe(1);
    expect(svc.wallet.releaseHeldFunds).toHaveBeenCalledWith(String(HOST), 180000, expect.any(String), `HALL-${ID}`);
    expect(get().status).toBe(HallBookingStatus.COMPLETED);
  });
});
