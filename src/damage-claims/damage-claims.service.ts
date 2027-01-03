import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { isValidObjectId, Model, Types } from 'mongoose';
import { Booking, BookingDocument, BookingStatus, PaymentStatus } from '../bookings/schema/booking.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { UserRole } from '../users/schemas/user.schema';
import { DamageClaim, DamageClaimDocument, DamageStatus } from './damage-claim.schema';

const DAY = 86_400_000;
/** Like Airbnb: the host has 14 days after the departure to ask */
export const CLAIM_DAYS = 14;
const ANSWER_MS = 3 * DAY;
/** Below what Mobile Money can charge */
const MIN_AMOUNT = 500;
export const MAX_AMOUNT = 3_000_000;
const PHOTO_FOLDER_PATH = '/horohouse/damage-claims/';

type Actor = { _id?: any; id?: any; role?: string };
const idOf = (u: Actor) => String(u._id ?? u.id);
const fcfa = (n: number) => `${Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;

/** When a host can ask for damage on this booking, or null if never */
export function claimWindow(b: Pick<Booking, 'status' | 'paymentStatus' | 'checkIn' | 'checkOut'>, now = Date.now()) {
  const stayed = b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.COMPLETED;
  if (!stayed || b.paymentStatus !== PaymentStatus.PAID) return null;
  const opensAt = new Date(b.checkIn);
  const closesAt = new Date(new Date(b.checkOut).getTime() + CLAIM_DAYS * DAY);
  return { opensAt, closesAt, isOpen: now >= opensAt.getTime() && now <= closesAt.getTime() };
}

/**
 * The host asks for the cost of damage; the guest agrees, or HoroHouse decides. The guest then
 * pays in the app and the money goes to the host's wallet. HoroHouse advances nothing: until it
 * is paid, the guest can't book another stay (BookingsService.assertNothingOwed).
 */
@Injectable()
export class DamageClaimsService {
  private readonly logger = new Logger(DamageClaimsService.name);

  constructor(
    @InjectModel(DamageClaim.name) private readonly claims: Model<DamageClaimDocument>,
    @InjectModel(Booking.name) private readonly bookings: Model<BookingDocument>,
    private readonly notifications: NotificationsService,
  ) {}

  // ── Host ────────────────────────────────────────────────────────────────

  async create(user: Actor, dto: { bookingId: string; amount: number; description: string; photos: string[] }): Promise<DamageClaim> {
    const b = await this.findBooking(dto.bookingId);
    // Money: the host of the booking only, not a co-host
    if (String(b.hostId) !== idOf(user)) throw new ForbiddenException('Only the host of this booking can ask for damage');
    const w = claimWindow(b);
    if (!w) throw new BadRequestException('You can only ask for damage on a paid, confirmed stay');
    if (!w.isOpen) {
      throw new BadRequestException(Date.now() < w.opensAt.getTime()
        ? 'You can ask for damage from the check-in day'
        : `The ${CLAIM_DAYS} days to ask for damage have passed. Contact support for help.`);
    }
    if (dto.amount < MIN_AMOUNT || dto.amount > MAX_AMOUNT) {
      throw new BadRequestException(`The amount must be between ${MIN_AMOUNT} and ${MAX_AMOUNT} FCFA`);
    }
    if (!dto.photos.length || dto.photos.some((u) => !this.isOurPhoto(u))) throw new BadRequestException('Add at least one photo of the damage');

    let claim: DamageClaimDocument;
    try {
      claim = await this.claims.create({
        bookingId: b._id, guestId: b.guestId, hostId: b.hostId, propertyId: b.propertyId,
        description: dto.description, photos: dto.photos, amountAsked: dto.amount,
        answerBy: new Date(Date.now() + ANSWER_MS),
      });
    } catch (err: any) {
      if (err?.code === 11000) throw new ConflictException('You already asked for damage on this stay');
      throw err;
    }
    await this.tell(claim, 'guest', {
      title: 'Your host reports damage',
      message: `They ask for ${fcfa(dto.amount)}. Look at it and answer within 3 days.`,
      fr: { title: 'Votre hôte signale des dégâts', message: `Il demande ${fcfa(dto.amount)}. Regardez et répondez sous 3 jours.` },
    });
    return claim;
  }

  async withdraw(user: Actor, id: string): Promise<DamageClaim> {
    const c = await this.find(id);
    if (String(c.hostId) !== idOf(user)) throw new ForbiddenException('This is not your request');
    const done = await this.move(id, [DamageStatus.WAITING_GUEST, DamageStatus.REVIEW, DamageStatus.AWAITING_PAYMENT], { status: DamageStatus.WITHDRAWN });
    await this.tell(done, 'guest', {
      title: 'Damage request withdrawn',
      message: 'Your host took back their request. You have nothing to pay.',
      fr: { title: 'Demande pour dégâts retirée', message: 'Votre hôte a retiré sa demande. Vous n’avez rien à payer.' },
    });
    return done;
  }

  // ── Guest ───────────────────────────────────────────────────────────────

  async answer(user: Actor, id: string, dto: { agree: boolean; message?: string }): Promise<DamageClaim> {
    const c = await this.find(id);
    if (String(c.guestId) !== idOf(user)) throw new ForbiddenException('This is not your booking');
    if (!dto.agree && !(dto.message ?? '').trim()) throw new BadRequestException('Tell us what happened');
    const answer = { guestAnswer: dto.message?.trim() || undefined, guestAnsweredAt: new Date() };
    if (dto.agree) {
      const done = await this.move(id, [DamageStatus.WAITING_GUEST, DamageStatus.REVIEW], { ...answer, status: DamageStatus.AWAITING_PAYMENT, amountDue: c.amountAsked });
      await this.tell(done, 'host', {
        title: 'Your guest agrees to pay for the damage',
        message: `We tell you as soon as the ${fcfa(c.amountAsked)} are paid.`,
        fr: { title: 'Votre voyageur accepte de payer les dégâts', message: `Nous vous prévenons dès que les ${fcfa(c.amountAsked)} sont payés.` },
      });
      return done;
    }
    const done = await this.move(id, [DamageStatus.WAITING_GUEST], { ...answer, status: DamageStatus.REVIEW });
    await this.toReview(done, 'The guest disagrees.');
    return done;
  }

  // ── Both ────────────────────────────────────────────────────────────────

  async forBooking(user: Actor, bookingId: string) {
    const b = await this.findBooking(bookingId);
    const isHost = String(b.hostId) === idOf(user);
    const isGuest = String(b.guestId) === idOf(user);
    if (!isHost && !isGuest && user.role !== UserRole.ADMIN) return { claim: null, canAsk: false, closesAt: null };
    const claim = await this.claims.findOne({ bookingId: b._id }).lean();
    const w = claimWindow(b);
    return { claim, canAsk: isHost && !claim && !!w?.isOpen, closesAt: w?.closesAt ?? null, maxAmount: MAX_AMOUNT };
  }

  // ── Admin ───────────────────────────────────────────────────────────────

  async adminList(state: 'open' | 'done') {
    const filter = state === 'open'
      ? { status: { $in: [DamageStatus.REVIEW, DamageStatus.WAITING_GUEST, DamageStatus.AWAITING_PAYMENT] } }
      : { status: { $in: [DamageStatus.PAID, DamageStatus.REJECTED, DamageStatus.WITHDRAWN] } };
    const [items, toDecide] = await Promise.all([
      this.claims.find(filter).sort({ createdAt: state === 'open' ? 1 : -1 }).limit(100)
        .populate('guestId', 'name email phoneNumber').populate('hostId', 'name email phoneNumber')
        .populate('propertyId', 'title').populate('bookingId', 'checkIn checkOut priceBreakdown.totalAmount').lean(),
      this.claims.countDocuments({ status: DamageStatus.REVIEW }),
    ]);
    return { items, toDecide };
  }

  /** amount 0 = nothing is owed */
  async decide(admin: Actor, id: string, dto: { amount: number; note: string }): Promise<DamageClaim> {
    const c = await this.find(id);
    if (dto.amount > c.amountAsked) throw new BadRequestException('You can’t ask for more than the host did');
    if (dto.amount > 0 && dto.amount < MIN_AMOUNT) throw new BadRequestException(`At least ${MIN_AMOUNT} FCFA, or 0 for nothing`);
    const owed = dto.amount > 0;
    const done = await this.move(id, [DamageStatus.REVIEW], {
      status: owed ? DamageStatus.AWAITING_PAYMENT : DamageStatus.REJECTED,
      amountDue: dto.amount, decisionNote: dto.note, decidedBy: new Types.ObjectId(idOf(admin)), decidedAt: new Date(),
    });
    const en = owed ? `${fcfa(dto.amount)} to pay for the damage.` : 'Nothing to pay.';
    const fr = owed ? `${fcfa(dto.amount)} à payer pour les dégâts.` : 'Rien à payer.';
    for (const who of ['guest', 'host'] as const) {
      await this.tell(done, who, {
        title: 'We decided about the damage', message: `${en} ${dto.note}`,
        fr: { title: 'Nous avons tranché pour les dégâts', message: `${fr} ${dto.note}` },
      });
    }
    return done;
  }

  // ── Payment (called by checkout) ────────────────────────────────────────

  async payable(userId: string, id: string) {
    const c = await this.find(id);
    if (String(c.guestId) !== String(userId)) throw new ForbiddenException('This is not your booking');
    if (c.status !== DamageStatus.AWAITING_PAYMENT || !(Number(c.amountDue) > 0)) throw new ConflictException('There is nothing to pay');
    const b: any = await this.bookings.findById(c.bookingId).populate('propertyId', 'title').lean();
    const propertyTitle: string = b?.propertyId?.title ?? '';
    return { amount: c.amountDue!, label: `Dégâts · ${propertyTitle}`.trim(), propertyTitle, bookingId: String(c.bookingId) };
  }

  async markPaid(id: string, p: { amount: number; checkoutPaymentId: string; paidAt?: Date }): Promise<{ result: 'activated' | 'already_done' | 'not_possible'; hostId: string }> {
    const c = await this.find(id);
    const hostId = String(c.hostId);
    if (c.status === DamageStatus.PAID) {
      return { result: c.checkoutPaymentId === p.checkoutPaymentId ? 'already_done' : 'not_possible', hostId };
    }
    const done = await this.claims.findOneAndUpdate(
      { _id: c._id, status: DamageStatus.AWAITING_PAYMENT, amountDue: p.amount },
      { $set: { status: DamageStatus.PAID, paidAt: p.paidAt ?? new Date(), checkoutPaymentId: p.checkoutPaymentId } },
      { new: true },
    );
    if (!done) return { result: 'not_possible', hostId };
    await this.tell(done, 'host', {
      title: 'Damage paid', message: `${fcfa(p.amount)} are in your wallet.`,
      fr: { title: 'Dégâts payés', message: `${fcfa(p.amount)} sont dans votre portefeuille.` },
    });
    await this.tell(done, 'guest', {
      title: 'Payment received', message: 'The damage is settled. Thank you.',
      fr: { title: 'Paiement reçu', message: 'Les dégâts sont réglés. Merci.' },
    });
    return { result: 'activated', hostId };
  }

  // ── No answer in 3 days: HoroHouse decides ──────────────────────────────

  @Cron(CronExpression.EVERY_HOUR)
  async passUnanswered(now = new Date()): Promise<number> {
    const late = await this.claims.find({ status: DamageStatus.WAITING_GUEST, answerBy: { $lte: now } }).select('_id').limit(100).lean();
    let n = 0;
    for (const { _id } of late) {
      const done = await this.claims.findOneAndUpdate({ _id, status: DamageStatus.WAITING_GUEST }, { $set: { status: DamageStatus.REVIEW } }, { new: true });
      if (!done) continue;
      n++;
      await this.toReview(done, 'The guest did not answer in 3 days.');
    }
    return n;
  }

  // ── Helpers ─────────────────────────────────────────────────────────────

  isOurPhoto(url: string): boolean {
    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    return !!cloud && url.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`) && url.includes(PHOTO_FOLDER_PATH);
  }

  private async move(id: string, from: DamageStatus[], set: Record<string, unknown>): Promise<DamageClaimDocument> {
    const done = await this.claims.findOneAndUpdate({ _id: id, status: { $in: from } }, { $set: set }, { new: true });
    if (!done) throw new ConflictException('This request has already been answered');
    return done;
  }

  private async toReview(c: DamageClaimDocument, why: string): Promise<void> {
    try {
      await this.notifications.notifyAdmins({
        title: 'Damage to decide', message: `${fcfa(c.amountAsked)} asked for booking ${c.bookingId}. ${why}`,
        link: '/admin/damage', metadata: { bookingId: String(c.bookingId), claimId: String(c._id) },
      });
    } catch (err: any) {
      this.logger.warn(`Admins not told about damage ${c._id}: ${err?.message}`);
    }
  }

  private async findBooking(id: string): Promise<BookingDocument> {
    const b = isValidObjectId(id) ? await this.bookings.findById(id) : null;
    if (!b) throw new NotFoundException('Booking not found');
    return b;
  }

  private async find(id: string): Promise<DamageClaimDocument> {
    const c = isValidObjectId(id) ? await this.claims.findById(id) : null;
    if (!c) throw new NotFoundException('Request not found');
    return c;
  }

  /** The claim is already saved: a failed notice must not undo it */
  private async tell(c: DamageClaim, who: 'guest' | 'host', p: { title: string; message: string; fr: { title: string; message: string } }): Promise<void> {
    try {
      await this.notifications.create({
        userId: String(who === 'guest' ? c.guestId : c.hostId), type: NotificationType.BOOKING_ISSUE, ...p,
        link: who === 'guest' ? `/booking/${c.bookingId}` : `/host/booking/${c.bookingId}`,
        metadata: { bookingId: String(c.bookingId), propertyId: String(c.propertyId) },
      } as any);
    } catch (err: any) {
      this.logger.warn(`Damage notice failed: ${err?.message}`);
    }
  }
}
