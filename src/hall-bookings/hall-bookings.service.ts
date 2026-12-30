// Booking a salle de fête: the guest asks for a date and slot, the owner accepts or declines,
// either can cancel. Accepting holds the date (a whole day holds both day and evening) and
// declines the other requests it clashes with. Everyone concerned is told in the app and on
// their phone, in their language.
import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, forwardRef, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { WalletService } from '../payments/services/wallet.service';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ModuleRef } from '@nestjs/core';
import { CamerPayService } from '../payments/services/camerpay.service';
import { assertCanRefund } from '../auth/team-areas';
import { Property, PropertyDocument, ListingType, ApprovalStatus } from '../properties/schemas/property.schema';
import { User, UserRole } from '../users/schemas/user.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { cleanEventHall, HALL_EVENT_TYPES, HALL_SLOTS, type HallSlot } from '../properties/event-hall';
import { HallBooking, HallBookingDocument, HallBookingStatus, HallPayPart, HOLDING_STATUSES } from './hall-booking.schema';
import { addDays, priceHall, slotsClash, todayInCameroon } from './hall-pricing';

export interface RequestHallInput {
  propertyId: string;
  date: string;
  slot: HallSlot;
  guests: number;
  eventType?: string;
  extras?: string[];
  message?: string;
}

const SLOT_WORDS: Record<HallSlot, { en: string; fr: string }> = {
  full_day: { en: 'whole day', fr: 'journée complète' },
  day: { en: 'day', fr: 'journée' },
  evening: { en: 'evening', fr: 'soirée' },
};
/** "2027-01-15" → "15/01/2027" */
const dmy = (date: string) => date.split('-').reverse().join('/');
const idOf = (v: any) => String(v?._id ?? v ?? '');
/** HoroHouse's commission on what the owner receives (deposit and balance), as for stays */
export const HALL_PLATFORM_FEE_RATE = 0.1;
const PART_WORDS: Record<HallPayPart, { fr: string }> = {
  deposit: { fr: 'acompte' },
  balance: { fr: 'solde' },
  caution: { fr: 'caution' },
};

@Injectable()
export class HallBookingsService {
  private readonly logger = new Logger(HallBookingsService.name);

  constructor(
    @InjectModel(HallBooking.name) private readonly bookings: Model<HallBookingDocument>,
    @InjectModel(Property.name) private readonly properties: Model<PropertyDocument>,
    @Optional() private readonly notifications?: NotificationsService,
    @Optional() @Inject(forwardRef(() => WalletService)) private readonly wallet?: WalletService,
    @Optional() private readonly moduleRef?: ModuleRef,
  ) {}

  // ── Payments (through checkout, purpose "hall") ─────────────────────────────

  /**
   * What the guest pays for `part` now: the deposit once accepted, the balance once the
   * deposit is paid, the caution any time after acceptance. Before the event only.
   */
  async payable(bookingId: string, part: HallPayPart, userId: string): Promise<{ amount: number; label: string; propertyTitle: string }> {
    const b: any = await this.load(bookingId);
    if (idOf(b.guestId) !== String(userId)) throw new ForbiddenException('Only the guest pays this booking');
    if (b.status !== HallBookingStatus.ACCEPTED) throw new BadRequestException('The owner must accept the request first');
    if (b.date < todayInCameroon()) throw new BadRequestException('The event date has passed');
    const paid = b.payments ?? {};
    if (paid[part]) throw new ConflictException('Already paid');
    if (part === 'balance' && !paid.deposit) throw new BadRequestException('Pay the deposit first');
    const amount = part === 'deposit' ? b.price?.deposit : part === 'balance' ? b.price?.balance : b.price?.caution;
    if (!(Number(amount) > 0)) throw new BadRequestException('Nothing to pay for this');
    const p: any = await this.properties.findById(b.propertyId).select('title').lean().exec();
    const title = String(p?.title ?? 'Salle');
    return { amount: Number(amount), label: `${title} · ${PART_WORDS[part].fr} · ${dmy(b.date)}`, propertyTitle: title };
  }

  /**
   * A part was paid (called once per paid checkout). Deposit and balance: the owner's share
   * (after the 10 % commission) is held in their wallet until the day after the event. The
   * caution stays with HoroHouse. `not_possible` (cancelled meanwhile…) lets checkout flag
   * the payment for a refund.
   */
  async markPaid(bookingId: string, part: HallPayPart, info: { amount: number; checkoutPaymentId: string; method?: string; providerReference?: string; paidAt?: Date }): Promise<'activated' | 'already_done' | 'not_possible'> {
    if (!Types.ObjectId.isValid(bookingId)) return 'not_possible';
    const b: any = await this.bookings.findById(bookingId).lean().exec();
    if (!b) return 'not_possible';
    if (b.payments?.[part]?.checkoutPaymentId === info.checkoutPaymentId) return 'already_done';
    if (b.payments?.[part] || b.status !== HallBookingStatus.ACCEPTED) return 'not_possible';

    const earns = part !== 'caution';
    const platformFee = earns ? Math.round(info.amount * HALL_PLATFORM_FEE_RATE) : 0;
    const hostShare = earns ? info.amount - platformFee : 0;
    const record = {
      amount: info.amount, paidAt: info.paidAt ?? new Date(), checkoutPaymentId: info.checkoutPaymentId,
      method: info.method, providerReference: info.providerReference,
      ...(earns ? { hostShare, platformFee } : {}),
    };
    // Only once per part, and only while still accepted
    const set: any = { [`payments.${part}`]: record };
    if (part === 'caution') set.cautionState = 'held';
    const updated = await this.bookings.findOneAndUpdate(
      { _id: b._id, status: HallBookingStatus.ACCEPTED, [`payments.${part}`]: { $exists: false } },
      { $set: set, ...(earns ? { $inc: { hostHeld: hostShare } } : {}) },
      { new: true },
    ).lean().exec();
    if (!updated) return 'not_possible';
    if (earns && hostShare > 0) {
      try { await this.wallet?.holdFunds(idOf(b.hostId), hostShare); } catch (e: any) {
        this.logger.error(`Hall booking ${bookingId}: hold of ${hostShare} for the owner failed: ${e?.message}`);
      }
    }
    const p: any = await this.properties.findById(b.propertyId).select('title images').lean().exec();
    const amt = `${info.amount.toLocaleString('fr-FR')} FCFA`;
    const words = {
      deposit: { enT: 'Deposit received', en: 'the deposit', frT: 'Acompte reçu', fr: "l'acompte" },
      balance: { enT: 'Balance received', en: 'the balance', frT: 'Solde reçu', fr: 'le solde' },
      caution: { enT: 'Caution received', en: 'the caution', frT: 'Caution reçue', fr: 'la caution' },
    }[part];
    void this.tell(idOf(b.hostId), NotificationType.PAYMENT_RECEIVED, String(b._id), p,
      { title: words.enT, message: `The guest paid ${words.en} (${amt}) for "${p?.title}" on ${dmy(b.date)}.` },
      { title: words.frT, message: `Le client a payé ${words.fr} (${amt}) pour « ${p?.title} » le ${dmy(b.date)}.` },
      '/hall-bookings/hosting');
    return 'activated';
  }

  /**
   * Every morning: the events that took place are done, and the owner's held money becomes
   * withdrawable (the day after the event, as for stays).
   */
  @Cron(CronExpression.EVERY_DAY_AT_6AM, { name: 'hall-payouts', timeZone: 'Africa/Douala' })
  async releasePastEvents(): Promise<number> {
    const today = todayInCameroon();
    const due: any[] = await this.bookings
      .find({ status: HallBookingStatus.ACCEPTED, date: { $lt: today }, payoutReleasedAt: { $exists: false } })
      .limit(500)
      .lean()
      .exec();
    let released = 0;
    for (const b of due) {
      // Claim it first, so two servers never release twice
      const claimed = await this.bookings.findOneAndUpdate(
        { _id: b._id, payoutReleasedAt: { $exists: false } },
        { $set: { payoutReleasedAt: new Date(), status: HallBookingStatus.COMPLETED } },
      ).lean().exec();
      if (!claimed) continue;
      const held = Number(b.hostHeld) || 0;
      if (held > 0 && this.wallet) {
        try {
          await this.wallet.releaseHeldFunds(idOf(b.hostId), held, `Event hall booking ${dmy(b.date)}`, `HALL-${b._id}`);
          released++;
        } catch (e: any) {
          // Put it back to be retried tomorrow
          await this.bookings.updateOne({ _id: b._id }, { $unset: { payoutReleasedAt: 1 }, $set: { status: HallBookingStatus.ACCEPTED } }).exec();
          this.logger.error(`Hall booking ${b._id}: payout release failed: ${e?.message}`);
        }
      }
    }
    if (due.length) this.logger.log(`Hall events done: ${due.length}, payouts released: ${released}`);
    return released;
  }

  // ── Cautions (the team gives them back after the event) ──────────────────────

  /**
   * Admin: cautions to settle (`open`: held, event passed or booking closed, first) or
   * settled ones (`done`). With the hall, guest and owner, for the finance screen.
   */
  async adminCautions(state: 'open' | 'done' = 'open', limit = 100): Promise<any[]> {
    const filter: any = state === 'done'
      ? { cautionState: { $in: ['refunded', 'kept', 'partly_kept'] } }
      : { cautionState: { $in: ['held', 'settling'] } };
    const rows: any[] = await this.bookings.find(filter)
      .sort(state === 'done' ? { 'cautionSettlement.at': -1 } : { date: 1 })
      .limit(Math.min(Math.max(limit, 1), 300))
      .populate('propertyId', 'title city images')
      .populate('guestId', 'name email phoneNumber profilePicture')
      .populate('hostId', 'name email phoneNumber profilePicture')
      .lean().exec();
    const today = todayInCameroon();
    return rows.map((b) => ({
      ...b,
      cautionAmount: b.payments?.caution?.amount ?? 0,
      // Settle once the event is over (or the booking closed); before that only by exception
      eventPassed: b.date < today || [HallBookingStatus.CANCELLED, HallBookingStatus.DECLINED].includes(b.status),
    }));
  }

  /**
   * Admin: settle a caution. `keep` XAF (0 by default) goes to the owner for damage, with a
   * reason; the rest goes back to the guest through CamerPay (or their wallet if they paid
   * from it). Claimed first, so it can only ever be settled once; a failed refund leaves it held.
   */
  async settleCaution(id: string, admin: any, input: { keep?: number; reason?: string; note?: string }): Promise<HallBooking> {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Hall booking not found');
    const current: any = await this.bookings.findById(id).lean().exec();
    if (!current) throw new NotFoundException('Hall booking not found');
    const paid = current.payments?.caution;
    if (!paid || current.cautionState !== 'held') throw new ConflictException('There is no caution waiting to be settled on this booking');
    const total = Number(paid.amount) || 0;
    const keep = Math.round(Number(input.keep) || 0);
    if (keep < 0 || keep > total) throw new BadRequestException(`Keep between 0 and ${total} XAF`);
    const reason = input.reason?.trim();
    if (keep > 0 && !reason) throw new BadRequestException('Say why part of the caution is kept (the guest and owner see it)');
    const refund = total - keep;
    // Team members: refunds within their limit, written out (the owner of HoroHouse above that)
    if (refund > 0) assertCanRefund(admin, refund);

    const by = { id: idOf(admin), name: admin?.name ?? admin?.email };
    const claimed: any = await this.bookings.findOneAndUpdate(
      { _id: current._id, cautionState: 'held' },
      { $set: { cautionState: 'settling' } },
      { new: true },
    ).lean().exec();
    if (!claimed) throw new ConflictException('This caution is already being settled');

    const fail = async (msg: string, err: any) => {
      await this.bookings.updateOne({ _id: current._id }, {
        $set: { cautionState: 'held', 'cautionSettlement.error': msg, 'cautionSettlement.at': new Date(), 'cautionSettlement.by': by.id },
      }).exec();
      this.logger.error(`Hall booking ${id}: caution refund failed: ${msg}`);
      throw err;
    };

    let via: 'camerpay' | 'wallet' | undefined;
    if (refund > 0) {
      const label = `Caution — salle de fête ${dmy(current.date)}`;
      if (paid.method === 'wallet') {
        if (!this.wallet) await fail('Wallet unavailable', new BadGatewayException('The wallet is not available on this server'));
        try { await this.wallet!.creditWallet(idOf(current.guestId), refund, label, `HALL-CAUTION-${current._id}`); via = 'wallet'; } catch (e: any) {
          await fail(String(e?.message ?? e).slice(0, 300), new BadGatewayException(`Wallet refund failed: ${e?.message}`));
        }
      } else {
        if (!paid.providerReference) {
          await fail('No CamerPay reference', new BadRequestException('No CamerPay reference on this caution payment. Refund it in CamerPay first.'));
        }
        const camerPay = this.moduleRef?.get(CamerPayService, { strict: false });
        if (!camerPay) await fail('CamerPay unavailable', new BadGatewayException('CamerPay is not available on this server'));
        try { await camerPay!.refundPayment(paid.providerReference, refund, input.note?.trim() || 'HoroHouse caution refund'); via = 'camerpay'; } catch (e: any) {
          const msg = String(e?.message ?? e).slice(0, 300);
          await fail(msg, new BadGatewayException(`CamerPay refused the refund: ${msg}`));
        }
      }
    }
    if (keep > 0 && this.wallet) {
      try {
        await this.wallet.creditWallet(idOf(current.hostId), keep, `Caution kept for damage — ${dmy(current.date)}`, `HALL-DAMAGE-${current._id}`);
      } catch (e: any) {
        // The guest part is done: record it and say so, the owner part is retried by hand
        this.logger.error(`Hall booking ${id}: crediting ${keep} XAF kept from the caution to the owner failed: ${e?.message}`);
      }
    }

    const state = keep === 0 ? 'refunded' : refund === 0 ? 'kept' : 'partly_kept';
    const settlement = { refunded: refund, kept: keep, reason, note: input.note?.trim() || undefined, via, at: new Date(), by: by.id, byName: by.name };
    const done: any = await this.bookings.findByIdAndUpdate(current._id, { $set: { cautionState: state, cautionSettlement: settlement } }, { new: true }).lean().exec();
    this.logger.log(`Hall booking ${id}: caution settled by ${by.id} — refunded ${refund}, kept ${keep}`);

    const p: any = await this.properties.findById(current.propertyId).select('title images').lean().exec();
    const xaf = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;
    const why = reason ? ` Reason: ${reason}` : '';
    const pourquoi = reason ? ` Motif : ${reason}` : '';
    void this.tell(idOf(current.guestId), NotificationType.REFUND_PROCESSED, String(current._id), p,
      keep === 0
        ? { title: 'Caution refunded', message: `Your caution of ${xaf(refund)} for "${p?.title}" is on its way back to you.` }
        : { title: refund ? 'Caution partly refunded' : 'Caution kept', message: `${refund ? `${xaf(refund)} of your caution is on its way back; ` : ''}${xaf(keep)} was kept for damage at "${p?.title}".${why}` },
      keep === 0
        ? { title: 'Caution remboursée', message: `Votre caution de ${xaf(refund)} pour « ${p?.title} » vous est rendue.` }
        : { title: refund ? 'Caution remboursée en partie' : 'Caution retenue', message: `${refund ? `${xaf(refund)} de votre caution vous sont rendus ; ` : ''}${xaf(keep)} ont été retenus pour des dégâts à « ${p?.title} ».${pourquoi}` });
    if (keep > 0) {
      void this.tell(idOf(current.hostId), NotificationType.PAYMENT_RECEIVED, String(current._id), p,
        { title: 'Damage compensation', message: `${xaf(keep)} from the guest's caution was added to your wallet for "${p?.title}".${why}` },
        { title: 'Dédommagement reçu', message: `${xaf(keep)} de la caution du client ont été ajoutés à votre portefeuille pour « ${p?.title} ».${pourquoi}` },
        '/host/withdraw');
    }
    return done;
  }

  /** The dates and slots already held, from `from` for `days` days (public: for the calendar) */
  async taken(propertyId: string, from?: string, days = 120): Promise<{ date: string; slot: HallSlot }[]> {
    if (!Types.ObjectId.isValid(propertyId)) throw new NotFoundException('Hall not found');
    const start = from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : todayInCameroon();
    const end = addDays(start, Math.min(Math.max(days, 1), 400));
    const rows = await this.bookings
      .find({ propertyId: new Types.ObjectId(propertyId), status: { $in: HOLDING_STATUSES }, date: { $gte: start, $lt: end } })
      .select('date slot')
      .lean()
      .exec();
    return rows.map((r: any) => ({ date: r.date, slot: r.slot }));
  }

  async request(input: RequestHallInput, user: User): Promise<HallBooking> {
    const guestId = idOf(user);
    if (!Types.ObjectId.isValid(input.propertyId)) throw new NotFoundException('Hall not found');
    const p: any = await this.properties.findById(input.propertyId).lean().exec();
    if (!p || p.listingType !== ListingType.EVENT_HALL) throw new NotFoundException('Hall not found');
    if (!p.isActive || p.approvalStatus !== ApprovalStatus.APPROVED) throw new BadRequestException('This hall is not open for bookings');
    const hostId = idOf(p.ownerId);
    if (hostId === guestId) throw new BadRequestException('You can’t book your own hall');

    const hall = cleanEventHall(p.eventHall);
    if (!HALL_SLOTS.includes(input.slot) || !hall.slots[input.slot]?.enabled) {
      throw new BadRequestException('This hall isn’t offered for that slot');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new BadRequestException('Pick a date');
    const earliest = addDays(todayInCameroon(), hall.minNoticeDays ?? 0);
    if (input.date < earliest) {
      throw new BadRequestException(`This hall must be booked at least ${hall.minNoticeDays ?? 0} day(s) ahead`);
    }
    const guests = Math.round(Number(input.guests));
    const max = Math.max(hall.seated, hall.standing ?? 0);
    if (!(guests >= 1)) throw new BadRequestException('Give the number of guests');
    if (guests > max) throw new BadRequestException(`This hall holds up to ${max} guests`);

    await this.assertFree(input.propertyId, input.date, input.slot);

    const { price, extras, unknownExtras } = priceHall(hall, input.date, input.slot, input.extras ?? []);
    if (unknownExtras.length) throw new BadRequestException(`Unknown option: ${unknownExtras.join(', ')}`);
    const eventType = HALL_EVENT_TYPES.includes(input.eventType as any) ? input.eventType! : 'other';

    // One open request per guest, hall, date and slot
    const open = await this.bookings.exists({
      propertyId: p._id, guestId: new Types.ObjectId(guestId), date: input.date, slot: input.slot, status: HallBookingStatus.REQUESTED,
    });
    if (open) throw new ConflictException('You already asked for this date and slot');

    const created = await this.bookings.create({
      propertyId: p._id,
      guestId: new Types.ObjectId(guestId),
      hostId: new Types.ObjectId(hostId),
      date: input.date,
      slot: input.slot,
      guests,
      eventType,
      extras,
      message: String(input.message ?? '').trim().slice(0, 1000),
      price,
      ...(hall.cancellationPolicy ? { cancellationPolicy: hall.cancellationPolicy } : {}),
      status: HallBookingStatus.REQUESTED,
    });

    const name = String((user as any).name ?? '').trim();
    void this.tell(hostId, NotificationType.BOOKING_REQUEST, String(created._id), p,
      { title: 'New request for your hall', message: `${name || 'A guest'} asks for "${p.title}" on ${dmy(input.date)} (${SLOT_WORDS[input.slot].en}), ${guests} guests.` },
      { title: 'Nouvelle demande pour votre salle', message: `${name || 'Un client'} demande « ${p.title} » le ${dmy(input.date)} (${SLOT_WORDS[input.slot].fr}), ${guests} invités.` },
      '/hall-bookings/hosting');
    return created.toObject() as HallBooking;
  }

  /** The guest's requests and bookings, newest first */
  mine(user: User) {
    return this.bookings
      .find({ guestId: new Types.ObjectId(idOf(user)) })
      .sort({ createdAt: -1 })
      .populate('propertyId', 'title city neighborhood images eventHall')
      .lean()
      .exec();
  }

  /** Requests and bookings for the halls this user owns */
  hosting(user: User) {
    return this.bookings
      .find({ hostId: new Types.ObjectId(idOf(user)) })
      .sort({ date: 1, createdAt: -1 })
      .populate('propertyId', 'title city neighborhood images')
      .populate('guestId', 'name profilePicture')
      .lean()
      .exec();
  }

  async findOne(id: string, user: User) {
    const b: any = await this.load(id);
    this.assertParty(b, user);
    // With the hall and both people, for the booking screen
    return this.bookings
      .findById(b._id)
      .populate('propertyId', 'title city neighborhood images eventHall')
      .populate('guestId', 'name profilePicture')
      .populate('hostId', 'name profilePicture')
      .lean()
      .exec();
  }

  async accept(id: string, user: User) {
    const b: any = await this.load(id);
    this.assertHost(b, user);
    if (b.status !== HallBookingStatus.REQUESTED) throw new BadRequestException('This request was already answered');
    await this.assertFree(String(b.propertyId), b.date, b.slot);

    const updated: any = await this.bookings
      .findOneAndUpdate({ _id: b._id, status: HallBookingStatus.REQUESTED }, { status: HallBookingStatus.ACCEPTED, answeredAt: new Date() }, { new: true })
      .lean()
      .exec();
    if (!updated) throw new ConflictException('This request was already answered');

    // The other requests for a slot that now clashes are declined
    const others: any[] = await this.bookings
      .find({ propertyId: b.propertyId, date: b.date, status: HallBookingStatus.REQUESTED, _id: { $ne: b._id } })
      .lean()
      .exec();
    const p: any = await this.properties.findById(b.propertyId).select('title images').lean().exec();
    for (const o of others.filter((o) => slotsClash(o.slot, b.slot))) {
      await this.bookings.updateOne({ _id: o._id, status: HallBookingStatus.REQUESTED }, {
        status: HallBookingStatus.DECLINED, declineReason: 'Date taken', answeredAt: new Date(),
      }).exec();
      void this.tell(idOf(o.guestId), NotificationType.BOOKING_REJECTED, String(o._id), p,
        { title: 'Date no longer available', message: `"${p?.title}" is booked on ${dmy(o.date)}. Try another date.` },
        { title: 'Date plus disponible', message: `« ${p?.title} » est réservée le ${dmy(o.date)}. Essayez une autre date.` });
    }

    const deposit = Number(b.price?.deposit) || 0;
    void this.tell(idOf(b.guestId), NotificationType.BOOKING_CONFIRMED, String(b._id), p,
      { title: 'Your request was accepted', message: `"${p?.title}" is yours on ${dmy(b.date)}. Next: a deposit of ${deposit.toLocaleString('fr-FR')} FCFA.` },
      { title: 'Votre demande est acceptée', message: `« ${p?.title} » est à vous le ${dmy(b.date)}. Prochaine étape : un acompte de ${deposit.toLocaleString('fr-FR')} FCFA.` });
    return updated;
  }

  async decline(id: string, reason: string | undefined, user: User) {
    const b: any = await this.load(id);
    this.assertHost(b, user);
    if (b.status !== HallBookingStatus.REQUESTED) throw new BadRequestException('This request was already answered');
    const why = String(reason ?? '').trim().slice(0, 500);
    const updated = await this.bookings
      .findByIdAndUpdate(b._id, { status: HallBookingStatus.DECLINED, declineReason: why || undefined, answeredAt: new Date() }, { new: true })
      .lean()
      .exec();
    const p: any = await this.properties.findById(b.propertyId).select('title images').lean().exec();
    void this.tell(idOf(b.guestId), NotificationType.BOOKING_REJECTED, String(b._id), p,
      { title: 'Your request was declined', message: `"${p?.title}" isn’t available on ${dmy(b.date)}${why ? `: ${why}` : '.'}` },
      { title: 'Votre demande est refusée', message: `« ${p?.title} » n’est pas disponible le ${dmy(b.date)}${why ? ` : ${why}` : '.'}` });
    return updated;
  }

  async cancel(id: string, reason: string | undefined, user: User) {
    const b: any = await this.load(id);
    const by = this.assertParty(b, user);
    if (![HallBookingStatus.REQUESTED, HallBookingStatus.ACCEPTED].includes(b.status)) {
      throw new BadRequestException('This booking can’t be cancelled any more');
    }
    // Once something is paid, a refund is needed: HoroHouse's team handles that cancellation
    if (Object.keys(b.payments ?? {}).length > 0 && by !== 'admin') {
      throw new BadRequestException('A payment was made on this booking. Contact HoroHouse support to cancel it.');
    }
    const why = String(reason ?? '').trim().slice(0, 500);
    const updated = await this.bookings
      .findByIdAndUpdate(b._id, { status: HallBookingStatus.CANCELLED, cancelReason: why || undefined, cancelledBy: by === 'host' ? 'host' : 'guest' }, { new: true })
      .lean()
      .exec();
    const p: any = await this.properties.findById(b.propertyId).select('title images').lean().exec();
    const other = by === 'host' ? idOf(b.guestId) : idOf(b.hostId);
    void this.tell(other, NotificationType.BOOKING_CANCELLED, String(b._id), p,
      { title: 'Booking cancelled', message: `The booking of "${p?.title}" on ${dmy(b.date)} was cancelled${why ? `: ${why}` : '.'}` },
      { title: 'Réservation annulée', message: `La réservation de « ${p?.title} » le ${dmy(b.date)} est annulée${why ? ` : ${why}` : '.'}` },
      by === 'host' ? undefined : '/hall-bookings/hosting');
    return updated;
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private async load(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Booking not found');
    const b = await this.bookings.findById(id).lean().exec();
    if (!b) throw new NotFoundException('Booking not found');
    return b;
  }

  private assertHost(b: any, user: User) {
    if (idOf(b.hostId) !== idOf(user) && user.role !== UserRole.ADMIN) throw new ForbiddenException('Only the hall’s owner can answer');
  }

  /** The guest, the owner or an admin; says which */
  private assertParty(b: any, user: User): 'guest' | 'host' | 'admin' {
    if (idOf(b.guestId) === idOf(user)) return 'guest';
    if (idOf(b.hostId) === idOf(user)) return 'host';
    if (user.role === UserRole.ADMIN) return 'admin';
    throw new ForbiddenException('Not your booking');
  }

  /** Refuses a date and slot already held (a whole day holds both halves) */
  private async assertFree(propertyId: string, date: string, slot: HallSlot) {
    const held: any[] = await this.bookings
      .find({ propertyId: new Types.ObjectId(propertyId), date, status: { $in: HOLDING_STATUSES } })
      .select('slot')
      .lean()
      .exec();
    if (held.some((h) => slotsClash(h.slot, slot))) throw new ConflictException('This date and slot are already booked');
  }

  /** In-app + phone notice, in the person's language; never blocks the booking */
  private async tell(
    userId: string, type: NotificationType, bookingId: string, property: any,
    en: { title: string; message: string }, fr: { title: string; message: string }, link?: string,
  ) {
    if (!this.notifications || !Types.ObjectId.isValid(userId)) return;
    try {
      await this.notifications.create({
        userId, type, ...en,
        link: link ?? `/hall-bookings/${bookingId}`,
        metadata: { hallBookingId: bookingId, propertyId: idOf(property?._id) },
      } as any, fr);
    } catch (e: any) {
      this.logger.error(`Hall booking ${bookingId}: notice to ${userId} failed: ${e?.message}`);
    }
  }
}
