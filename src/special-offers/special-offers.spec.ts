import { Types } from 'mongoose';
import { SpecialOffersService } from './special-offers.service';

const HOST: any = { _id: new Types.ObjectId() };
const GUEST: any = { _id: new Types.ObjectId() };
const PROPERTY = { _id: new Types.ObjectId(), ownerId: HOST._id, title: 'Studio Bastos' };
const CONV = new Types.ObjectId().toString();

function make(booked: any[] = []) {
  const rows: any[] = [];
  const offers: any = {
    create: jest.fn(async (d: any) => { const o = { _id: new Types.ObjectId(), ...d, save: jest.fn() }; rows.push(o); return o; }),
    findById: jest.fn(async (id: string) => rows.find((r) => String(r._id) === id) ?? null),
    deleteOne: jest.fn(async ({ _id }: any) => { rows.splice(rows.findIndex((r) => r._id === _id), 1); }),
  };
  const bookingModel: any = {
    find: () => ({ select: () => ({ lean: async () => booked }) }),
    db: { model: () => ({ find: () => ({ select: () => ({ lean: async () => [PROPERTY] }) }) }) },
  };
  const users: any = { findById: () => ({ select: () => ({ lean: async () => ({ appLanguage: 'fr' }) }) }) };
  const bookings: any = {
    quoteStay: jest.fn(async () => ({ property: PROPERTY, nights: 2, checkIn: new Date(Date.now() + 9e8), checkOut: new Date(Date.now() + 11e8), priceBreakdown: { totalAmount: 50_000 } })),
    createBooking: jest.fn(async () => ({ _id: 'b' })),
  };
  const chat: any = {
    getConversation: jest.fn(async () => ({ participants: [{ userId: HOST._id }, { userId: GUEST._id }] })),
    sendMessage: jest.fn(async (..._a: any[]) => ({ _id: 'm' })),
  };
  const s = new SpecialOffersService(offers, bookingModel, users, bookings, chat, { announce: jest.fn() } as any);
  return { s, rows, chat, bookings, booked };
}
const dto = (total: number) => ({ conversationId: CONV, propertyId: String(PROPERTY._id), checkIn: '2027-02-01', checkOut: '2027-02-03', adults: 2, total });

describe('special offers', () => {
  it('must be lower than the normal price, and come from the host', async () => {
    const { s } = make();
    await expect(s.send(HOST, dto(50_000))).rejects.toThrow('lower');
    await expect(s.send(HOST, dto(100))).rejects.toThrow('at least');
    await expect(s.send({ _id: new Types.ObjectId() } as any, dto(40_000))).rejects.toThrow('Only the host');
  });

  it('the guest it was sent to books at that price; nobody else can', async () => {
    const { s, bookings, chat } = make();
    const { offer } = await s.send(HOST, dto(40_000));
    expect(offer).toMatchObject({ state: 'open', total: 40_000, normalTotal: 50_000 });
    expect(chat.sendMessage.mock.calls[0][1].content).toContain('Offre spéciale');
    await expect(s.accept({ _id: new Types.ObjectId() } as any, offer.id)).rejects.toThrow('not for you');
    await s.accept(GUEST, offer.id);
    expect(bookings.createBooking.mock.calls[0][2]).toEqual({ id: offer.id, total: 40_000 });
  });

  it('can’t be used once taken back, expired or booked', async () => {
    const { s, rows, booked } = make();
    const { offer } = await s.send(HOST, dto(40_000));
    await s.withdraw(HOST, offer.id);
    await expect(s.accept(GUEST, offer.id)).rejects.toThrow('took this offer back');
    rows[0].withdrawnAt = undefined;
    rows[0].expiresAt = new Date(Date.now() - 1);
    await expect(s.accept(GUEST, offer.id)).rejects.toThrow('expired');
    booked.push({ specialOfferId: rows[0]._id });
    await expect(s.accept(GUEST, offer.id)).rejects.toThrow('already booked');
  });

  it('leaves no offer behind when the message can’t be sent', async () => {
    const { s, rows, chat } = make();
    chat.sendMessage.mockRejectedValueOnce(new Error('blocked'));
    await expect(s.send(HOST, dto(40_000))).rejects.toThrow('blocked');
    expect(rows).toHaveLength(0);
  });
});
