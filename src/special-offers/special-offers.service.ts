import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { Booking, BookingDocument, BookingStatus, PaymentStatus } from '../bookings/schema/booking.schema';
import { BookingsService } from '../bookings/bookings.service';
import { ChatGateway } from '../chat/chat.gateway';
import { ChatService } from '../chat/chat.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { SpecialOffer, SpecialOfferDocument } from './special-offer.schema';

const OFFER_MS = 48 * 3_600_000;
/** Below what Mobile Money can charge */
const MIN_TOTAL = 500;
const fcfa = (n: number) => `${Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;

export type OfferState = 'open' | 'booked' | 'withdrawn' | 'expired';
export interface OfferRequest {
  conversationId: string; propertyId: string; roomId?: string; checkIn: string; checkOut: string; adults: number; children?: number;
}

/**
 * The host names a price for one guest, for dates they agreed on in the chat. Accepting makes an
 * ordinary Instant Book at that price (30 minutes to pay), so payment, refunds and the host's
 * payout work as for any other stay.
 */
@Injectable()
export class SpecialOffersService {
  constructor(
    @InjectModel(SpecialOffer.name) private readonly offers: Model<SpecialOfferDocument>,
    @InjectModel(Booking.name) private readonly bookingModel: Model<BookingDocument>,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    private readonly bookings: BookingsService,
    private readonly chat: ChatService,
    private readonly gateway: ChatGateway,
  ) {}

  /** What the stay normally costs, so the host sees what they give away */
  async quote(user: User, dto: OfferRequest) {
    await this.otherPerson(user, dto);
    const q = await this.bookings.quoteStay({ ...dto, guests: dto.adults + (dto.children ?? 0) });
    this.assertOwner(user, q.property);
    return { nights: q.nights, normalTotal: q.priceBreakdown.totalAmount, minTotal: MIN_TOTAL };
  }

  async send(user: User, dto: OfferRequest & { total: number }) {
    const guestId = await this.otherPerson(user, dto);
    const q = await this.bookings.quoteStay({ ...dto, guests: dto.adults + (dto.children ?? 0) });
    this.assertOwner(user, q.property);
    const normalTotal = q.priceBreakdown.totalAmount;
    if (dto.total < MIN_TOTAL) throw new BadRequestException(`The price must be at least ${MIN_TOTAL} FCFA`);
    if (dto.total >= normalTotal) throw new BadRequestException(`Your offer must be lower than the normal price (${normalTotal} FCFA)`);

    const endOfArrival = new Date(q.checkIn);
    endOfArrival.setUTCHours(23, 59, 59, 999);
    const offer = await this.offers.create({
      conversationId: new Types.ObjectId(dto.conversationId), sentBy: user._id, guestId: new Types.ObjectId(guestId),
      propertyId: q.property._id, ...(q.room ? { roomId: q.room._id } : {}),
      checkIn: q.checkIn, checkOut: q.checkOut, nights: q.nights, adults: dto.adults, children: dto.children ?? 0,
      total: dto.total, normalTotal,
      expiresAt: new Date(Math.min(Date.now() + OFFER_MS, endOfArrival.getTime())),
    });

    // Older apps and the website show these words; the app draws a card from `specialOffer`
    const guest: any = await this.users.findById(guestId).select('appLanguage').lean();
    const fr = guest?.appLanguage === 'fr';
    const day = (d: Date) => d.toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const content = fr
      ? `Offre spéciale : ${q.property.title}, du ${day(q.checkIn)} au ${day(q.checkOut)}, pour ${fcfa(dto.total)} au lieu de ${fcfa(normalTotal)}.`
      : `Special offer: ${q.property.title}, ${day(q.checkIn)} to ${day(q.checkOut)}, for ${fcfa(dto.total)} instead of ${fcfa(normalTotal)}.`;
    try {
      const message = await this.chat.sendMessage(String(user._id), { conversationId: dto.conversationId, content }, { specialOffer: String(offer._id) });
      await this.gateway.announce(dto.conversationId, message, String(user._id));
      return { offer: (await this.view([offer]))[0], message };
    } catch (err) {
      // Blocked, or the chat is gone: no offer without its message
      await this.offers.deleteOne({ _id: offer._id });
      throw err;
    }
  }

  async forConversation(user: User, conversationId: string) {
    await this.chat.getConversation(conversationId, String(user._id));
    const rows = await this.offers.find({ conversationId: new Types.ObjectId(conversationId) }).sort({ createdAt: -1 }).limit(50);
    return this.view(rows);
  }

  /** The guest says yes: a booking at the offered price, to pay within 30 minutes */
  async accept(user: User, id: string): Promise<Booking> {
    const offer = await this.find(id);
    if (String(offer.guestId) !== String(user._id)) throw new ForbiddenException('This offer is not for you');
    const [{ state }] = await this.view([offer]);
    if (state !== 'open') {
      throw new ConflictException(state === 'booked' ? 'You already booked this offer' : state === 'withdrawn' ? 'The host took this offer back' : 'This offer has expired');
    }
    return this.bookings.createBooking(
      {
        propertyId: String(offer.propertyId), ...(offer.roomId ? { roomId: String(offer.roomId) } : {}),
        checkIn: offer.checkIn.toISOString(), checkOut: offer.checkOut.toISOString(),
        guests: { adults: offer.adults, children: offer.children, infants: 0, pets: 0 },
      } as any,
      user,
      { id: String(offer._id), total: offer.total },
    );
  }

  async withdraw(user: User, id: string) {
    const offer = await this.find(id);
    if (String(offer.sentBy) !== String(user._id)) throw new ForbiddenException('This is not your offer');
    const [{ state }] = await this.view([offer]);
    if (state !== 'open') throw new ConflictException('This offer is no longer open');
    offer.withdrawnAt = new Date();
    await offer.save();
    return (await this.view([offer]))[0];
  }

  // ── Helpers ─────────────────────────────────────────────────────────────

  /** A lower price is the owner's money: a co-host can't give it away */
  private assertOwner(user: User, property: any): void {
    const me = String(user._id);
    if (String(property.ownerId) !== me && String(property.agentId ?? '') !== me) {
      throw new ForbiddenException('Only the host of this listing can send an offer');
    }
  }

  /** The other person in this chat */
  private async otherPerson(user: User, dto: OfferRequest): Promise<string> {
    const c = await this.chat.getConversation(dto.conversationId, String(user._id));
    if (c.isSupport) throw new BadRequestException('You can’t send an offer to support');
    const other = c.participants.map((p) => String((p.userId as any)?._id ?? p.userId ?? '')).find((x) => x && x !== String(user._id));
    if (!other) throw new NotFoundException('This person is no longer on HoroHouse');
    return other;
  }

  private async find(id: string): Promise<SpecialOfferDocument> {
    const o = isValidObjectId(id) ? await this.offers.findById(id) : null;
    if (!o) throw new NotFoundException('Offer not found');
    return o;
  }

  private async view(rows: SpecialOfferDocument[]) {
    if (!rows.length) return [];
    const booked = await this.bookingModel
      .find({ specialOfferId: { $in: rows.map((r) => r._id) }, paymentStatus: { $ne: PaymentStatus.UNPAID }, status: { $ne: BookingStatus.PENDING } })
      .select('specialOfferId').lean();
    const taken = new Set(booked.map((b: any) => String(b.specialOfferId)));
    const titles = new Map<string, any>();
    const Property = this.bookingModel.db.model('Property');
    (await Property.find({ _id: { $in: rows.map((r) => r.propertyId) } }).select('title images').lean()).forEach((p: any) => titles.set(String(p._id), p));
    const now = Date.now();
    return rows.map((r) => {
      const state: OfferState = taken.has(String(r._id)) ? 'booked' : r.withdrawnAt ? 'withdrawn' : r.expiresAt.getTime() <= now ? 'expired' : 'open';
      const p = titles.get(String(r.propertyId));
      return {
        id: String(r._id), state, guestId: String(r.guestId), propertyId: String(r.propertyId), title: p?.title ?? '', image: p?.images?.[0]?.url ?? null,
        checkIn: r.checkIn, checkOut: r.checkOut, nights: r.nights, adults: r.adults, children: r.children,
        total: r.total, normalTotal: r.normalTotal, expiresAt: r.expiresAt,
      };
    });
  }
}
