// Settling a hall's caution after the event: all back to the guest (CamerPay, or wallet when
// paid from it), or part kept for damage and given to the owner, once only.
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { HallBookingsService } from './hall-bookings.service';
import { HallBookingStatus } from './hall-booking.schema';
import { CamerPayService } from '../payments/services/camerpay.service';

const GUEST = new Types.ObjectId();
const HOST = new Types.ObjectId();
const ID = new Types.ObjectId();
const ADMIN = { _id: new Types.ObjectId(), role: 'admin', name: 'Admin' };

function build(over: any = {}, camerPayFails = false) {
  const svc: any = Object.create(HallBookingsService.prototype);
  svc.logger = { log: jest.fn(), error: jest.fn() };
  svc.notifications = { create: jest.fn(async () => ({})) };
  svc.wallet = { creditWallet: jest.fn(async () => ({})) };
  const camerPay = { refundPayment: jest.fn(async () => { if (camerPayFails) throw new Error('declined'); return {}; }) };
  svc.moduleRef = { get: (t: any) => (t === CamerPayService ? camerPay : null) };
  let doc: any = {
    _id: ID, guestId: GUEST, hostId: HOST, propertyId: new Types.ObjectId(), date: '2026-01-10',
    status: HallBookingStatus.COMPLETED, cautionState: 'held',
    payments: { caution: { amount: 50000, method: 'mtn_momo', providerReference: 'cp-ref', checkoutPaymentId: 'c1' } },
    ...over,
  };
  const chain = (v: any) => { const q: any = { select: () => q, lean: () => q, exec: async () => v }; return q; };
  svc.properties = { findById: () => chain({ title: 'Salle Les Palmiers' }) };
  svc.bookings = {
    findById: () => chain(doc),
    findOneAndUpdate: jest.fn((f: any, u: any) => {
      if (f.cautionState && doc.cautionState !== f.cautionState) return chain(null);
      doc = { ...doc, ...u.$set };
      return chain(doc);
    }),
    findByIdAndUpdate: jest.fn((_id: any, u: any) => { doc = { ...doc, ...u.$set }; return chain(doc); }),
    updateOne: jest.fn((_f: any, u: any) => { doc = { ...doc, cautionState: u.$set.cautionState }; return { exec: async () => ({}) }; }),
  };
  return { svc, camerPay, get: () => doc };
}

describe('settling a hall caution', () => {
  it('gives it all back through CamerPay and tells the guest', async () => {
    const { svc, camerPay, get } = build();
    await svc.settleCaution(String(ID), ADMIN, {});
    expect(camerPay.refundPayment).toHaveBeenCalledWith('cp-ref', 50000, expect.any(String));
    expect(svc.wallet.creditWallet).not.toHaveBeenCalled();
    expect(get()).toMatchObject({ cautionState: 'refunded', cautionSettlement: { refunded: 50000, kept: 0, via: 'camerpay' } });
    expect(svc.notifications.create).toHaveBeenCalledTimes(1);
  });

  it('keeps part for damage: the rest back to the guest, the kept part to the owner', async () => {
    const { svc, camerPay, get } = build();
    await svc.settleCaution(String(ID), ADMIN, { keep: 20000, reason: 'Chaises cassées' });
    expect(camerPay.refundPayment).toHaveBeenCalledWith('cp-ref', 30000, expect.any(String));
    expect(svc.wallet.creditWallet).toHaveBeenCalledWith(String(HOST), 20000, expect.any(String), `HALL-DAMAGE-${ID}`);
    expect(get()).toMatchObject({ cautionState: 'partly_kept', cautionSettlement: { refunded: 30000, kept: 20000 } });
    expect(svc.notifications.create).toHaveBeenCalledTimes(2);
  });

  it('keeping any of it needs a reason, and never more than was paid', async () => {
    const { svc } = build();
    await expect(svc.settleCaution(String(ID), ADMIN, { keep: 1000 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.settleCaution(String(ID), ADMIN, { keep: 60000, reason: 'x' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('paid from the wallet: goes back to the wallet', async () => {
    const { svc, camerPay } = build({ payments: { caution: { amount: 50000, method: 'wallet', checkoutPaymentId: 'c1' } } });
    await svc.settleCaution(String(ID), ADMIN, {});
    expect(camerPay.refundPayment).not.toHaveBeenCalled();
    expect(svc.wallet.creditWallet).toHaveBeenCalledWith(String(GUEST), 50000, expect.any(String), `HALL-CAUTION-${ID}`);
  });

  it('a refused refund leaves the caution held, to try again', async () => {
    const { svc, get } = build({}, true);
    await expect(svc.settleCaution(String(ID), ADMIN, {})).rejects.toThrow('CamerPay refused');
    expect(get().cautionState).toBe('held');
  });

  it('only once', async () => {
    const { svc } = build({ cautionState: 'refunded' });
    await expect(svc.settleCaution(String(ID), ADMIN, {})).rejects.toBeInstanceOf(ConflictException);
  });
});
