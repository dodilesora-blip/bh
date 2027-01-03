import { ConflictException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { SplitPaymentsService } from '../split-payments/split-payments.service';
import { SplitPaymentStatus, TenantShareStatus } from '../split-payments/schemas/split-payment.schema';
import { CheckoutService } from './checkout.service';
import { PurchaseGateway } from './purchase.gateway';
import { RentRequestController } from './rent-request.controller';

// A landlord's Mobile Money request, from the button to the rent marked paid. (CamerPay used to be
// called with a reference no webhook knew, so the money left the tenant and the rent stayed unpaid.)
const LANDLORD = new Types.ObjectId().toString();
const TENANT = new Types.ObjectId().toString();
const CYCLE = new Types.ObjectId().toString();
const ask = { tenantUserId: TENANT, momoPhone: '+237 677 00 00 00', momoProvider: 'mtn' } as any;
const by = (id: string, role = 'landlord') => ({ user: { _id: id, role } });

/** Just enough of a Mongoose model for CheckoutService */
function paymentsModel() {
  const rows: any[] = [];
  const val = (v: any) => (v instanceof Types.ObjectId ? String(v) : v);
  const fits = (r: any, f: any): boolean =>
    Object.entries(f).every(([k, want]: [string, any]) => {
      if (k === '$or') return want.some((x: any) => fits(r, x));
      const have = val(r[k]);
      if (want && typeof want === 'object' && !(want instanceof Types.ObjectId) && !(want instanceof Date)) {
        if ('$ne' in want) return have !== want.$ne;
        if ('$exists' in want) return (have !== undefined) === want.$exists;
        if ('$gt' in want) return have > want.$gt;
        if ('$lt' in want) return have < want.$lt;
      }
      return have === val(want);
    });
  const change = (r: any, u: any) => { Object.assign(r, u.$set ?? {}); for (const k of Object.keys(u.$unset ?? {})) delete r[k]; };
  const find = (f: any) => rows.find((r) => fits(r, f)) ?? null;
  return {
    rows,
    create: async (d: any) => { const r = { needsReview: false, ...d, id: String(d._id), save: async () => undefined }; rows.push(r); return r; },
    findOne: async (f: any) => find(f),
    exists: async (f: any) => find(f),
    updateOne: async (f: any, u: any) => { const r = find(f); if (r) change(r, u); return { modifiedCount: r ? 1 : 0 }; },
    findOneAndUpdate: async (f: any, u: any) => { const r = find(f); if (r) change(r, u); return r; },
  };
}

function setup(paid = 0) {
  const cycle: any = {
    _id: new Types.ObjectId(CYCLE), landlordUserId: new Types.ObjectId(LANDLORD), leaseId: 'lease1', propertyId: { title: 'Studio' },
    cycleLabel: 'December 2026', totalRent: 100_000, totalCollected: paid, status: SplitPaymentStatus.PENDING,
    tenantShares: [{ tenantUserId: new Types.ObjectId(TENANT), tenantName: 'Awa', amountDue: 100_000, amountPaid: paid, status: TenantShareStatus.UNPAID, dueDate: new Date() }],
    markModified: jest.fn(), save: jest.fn().mockResolvedValue(undefined),
  };
  const query: any = { populate: () => query, exec: async () => cycle };
  const notifications: any = { create: jest.fn().mockResolvedValue(undefined), notifyAdmins: jest.fn().mockResolvedValue(undefined) };
  const rent = new SplitPaymentsService({ findById: () => query } as any, {} as any, notifications, {} as any);
  const none: any = {};
  const users: any = { findById: () => ({ select: () => ({ lean: async () => ({ name: 'Awa', phoneNumber: '677000000' }) }) }) };
  const credited = new Set<string>();
  const wallet: any = { creditOnce: jest.fn(async (_u: string, _a: number, _d: string, ref: string) => { const first = !credited.has(ref); credited.add(ref); return first; }) };
  const transactions: any = { updateOne: jest.fn(async () => ({})) };
  const gateway = new PurchaseGateway(transactions, none, none, users, none, none, none, none, wallet, none, none, rent, none, none, none);
  const payments = paymentsModel();
  let status = 'pending';
  const camerpay: any = {
    initiate: jest.fn(async () => ({ uuid: 'cp-1', status: 'pending', payUrl: 'https://pay.test' })),
    verifyWebhook: (raw: Buffer, sig: string) => (sig === 'good' ? JSON.parse(raw.toString()) : null),
    getStatus: jest.fn(async () => ({ uuid: 'cp-1', status, amount: camerpay.initiate.mock.calls[0][0].amount, currency: 'XAF' })),
  };
  const config: any = { get: (k: string) => (k === 'CHECKOUT_PUBLIC_API_URL' ? 'https://api.test' : undefined) };
  const checkout = new CheckoutService(payments as any, camerpay, none, gateway, config, notifications);
  const confirm = (to: string) => { status = to; return checkout.handleWebhook(Buffer.from(JSON.stringify({ uuid: 'cp-1', status: to })), 'good'); };
  return { cycle, payments, camerpay, notifications, confirm, wallet, transactions, controller: new RentRequestController(checkout, rent) };
}

describe('Rent requested by the landlord over Mobile Money', () => {
  it('is recorded when CamerPay confirms it, once, for what was left', async () => {
    const s = setup(30_000);
    const res = await s.controller.request(CYCLE, by(LANDLORD), ask);
    expect(res.amount).toBe(70_000);
    expect(s.camerpay.initiate).toHaveBeenCalledWith(expect.objectContaining({
      amount: 70_000, paymentMethod: 'mtn_momo', customerPhone: '+237677000000', callbackUrl: 'https://api.test/checkout/webhooks/camerpay',
    }));
    expect(String(s.payments.rows[0].userId)).toBe(TENANT);
    expect(s.cycle.tenantShares[0].amountPaid).toBe(30_000); // nothing before the confirmation

    await s.confirm('completed');
    await s.confirm('completed'); // CamerPay retries
    expect(s.cycle.tenantShares[0]).toMatchObject({ amountPaid: 100_000, status: TenantShareStatus.PAID });
    expect(s.cycle.status).toBe(SplitPaymentStatus.COMPLETE);
    expect(s.payments.rows[0]).toMatchObject({ status: 'paid', needsReview: false });
  });

  it("puts 90% in the landlord's wallet and records the 10% fee, once", async () => {
    const s = setup(30_000);
    await s.controller.request(CYCLE, by(LANDLORD), ask);
    await s.confirm('completed');
    await s.confirm('completed');
    const ref = `RENT-${s.payments.rows[0]._id}`;
    expect(s.wallet.creditOnce).toHaveBeenCalledTimes(1);
    expect(s.wallet.creditOnce).toHaveBeenCalledWith(LANDLORD, 63_000, expect.stringContaining('Studio'), ref);
    expect(s.transactions.updateOne).toHaveBeenCalledTimes(1);
    expect(s.transactions.updateOne).toHaveBeenCalledWith(
      { flutterwaveReference: ref, type: 'commission' },
      { $setOnInsert: expect.objectContaining({ amount: 7_000, platformFee: 7_000 }) },
      { upsert: true },
    );
  });

  it('credits the landlord on the next confirmation when the wallet failed the first time', async () => {
    const s = setup();
    await s.controller.request(CYCLE, by(LANDLORD), ask);
    s.wallet.creditOnce.mockRejectedValueOnce(new Error('db down'));
    await expect(s.confirm('completed')).rejects.toThrow('db down');
    await s.confirm('completed');
    expect(s.wallet.creditOnce).toHaveBeenLastCalledWith(LANDLORD, 90_000, expect.any(String), expect.any(String));
    expect(s.cycle.tenantShares[0].amountPaid).toBe(100_000); // the rent itself is not counted twice
    expect(s.payments.rows[0].fulfilledAt).toBeDefined();
  });

  it('stays unpaid when the tenant refuses, and can be asked again', async () => {
    const s = setup();
    await s.controller.request(CYCLE, by(LANDLORD), ask);
    await s.confirm('failed');
    expect(s.cycle.tenantShares[0].amountPaid).toBe(0);
    await expect(s.controller.request(CYCLE, by(LANDLORD), ask)).resolves.toMatchObject({ amount: 100_000 });
  });

  it('never sends a second prompt while one is waiting', async () => {
    const s = setup();
    await s.controller.request(CYCLE, by(LANDLORD), ask);
    await expect(s.controller.request(CYCLE, by(LANDLORD), ask)).rejects.toBeInstanceOf(ConflictException);
    expect(s.camerpay.initiate).toHaveBeenCalledTimes(1);
  });

  it("is refused for someone else's rent, before anything reaches a phone", async () => {
    const s = setup();
    await expect(s.controller.request(CYCLE, by(new Types.ObjectId().toString()), ask)).rejects.toBeInstanceOf(NotFoundException);
    expect(s.camerpay.initiate).not.toHaveBeenCalled();
  });

  it('is flagged for a refund when cash settled the rent meanwhile', async () => {
    const s = setup();
    await s.controller.request(CYCLE, by(LANDLORD), ask);
    Object.assign(s.cycle.tenantShares[0], { amountPaid: 100_000, status: TenantShareStatus.PAID });
    await s.confirm('completed');
    expect(s.cycle.tenantShares[0].amountPaid).toBe(100_000);
    expect(s.payments.rows[0]).toMatchObject({ status: 'paid', needsReview: true });
    expect(s.notifications.notifyAdmins).toHaveBeenCalledTimes(1);
    expect(s.wallet.creditOnce).not.toHaveBeenCalled();
  });
});
