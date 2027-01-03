import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomInt } from 'crypto';
import { isValidObjectId, Model, Types } from 'mongoose';
import { Booking, BookingDocument, BookingStatus, PaymentStatus } from '../bookings/schema/booking.schema';
import { HostMessagesService } from '../host-messages/host-messages.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { User } from '../users/schemas/user.schema';
import { TripShare, TripShareDocument } from './trip-share.schema';

// No 0/O, 1/I/L: the code is often read aloud or copied by hand
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const DAY = 86_400_000;
const newCode = () => Array.from({ length: CODE_LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join('');
export const cleanCode = (v: unknown) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const firstName = (v?: string) => String(v ?? '').trim().split(/\s+/)[0] ?? '';

const PROPERTY = 'title address neighborhood city latitude longitude images shortTermAmenities.checkInTime shortTermAmenities.checkOutTime';

@Injectable()
export class TripGuestsService {
  constructor(
    @InjectModel(TripShare.name) private readonly shares: Model<TripShareDocument>,
    @InjectModel(Booking.name) private readonly bookings: Model<BookingDocument>,
    private readonly hostMessages: HostMessagesService,
    private readonly notifications: NotificationsService,
  ) {}

  // ── Whoever booked ──────────────────────────────────────────────────────

  async mine(user: User, bookingId: string) {
    const b = await this.ownBooking(user, bookingId);
    const share = await this.shares.findOne({ bookingId: b._id }).populate('people.userId', 'name profilePicture').lean();
    return {
      canShare: this.isLive(b),
      code: share?.code ?? null,
      room: this.room(b),
      people: (share?.people ?? []).filter((p: any) => p.userId).map((p: any) => ({ id: String(p.userId._id), name: p.userId.name, picture: p.userId.profilePicture ?? null })),
    };
  }

  async open(user: User, bookingId: string) {
    const b = await this.ownBooking(user, bookingId);
    if (!this.isLive(b)) throw new BadRequestException('You can share a trip once it is paid and confirmed');
    if (this.room(b) < 1) throw new BadRequestException('You booked for one person');
    const has = await this.shares.findOne({ bookingId: b._id }).select('code').lean();
    if (!has?.code) {
      for (let i = 0; ; i++) {
        try {
          await this.shares.updateOne({ bookingId: b._id }, { $set: { code: newCode() }, $setOnInsert: { ownerId: b.guestId } }, { upsert: true });
          break;
        } catch (err: any) {
          if (err?.code !== 11000 || i > 4) throw err;
        }
      }
    }
    return this.mine(user, bookingId);
  }

  /** The code stops working; the people who joined stay */
  async close(user: User, bookingId: string) {
    const b = await this.ownBooking(user, bookingId);
    await this.shares.updateOne({ bookingId: b._id }, { $unset: { code: 1 } });
    return this.mine(user, bookingId);
  }

  async remove(user: User, bookingId: string, personId: string) {
    const b = await this.ownBooking(user, bookingId);
    if (!isValidObjectId(personId)) throw new NotFoundException('Person not found');
    // A new code too: the person removed still knows the old one
    await this.shares.updateOne({ bookingId: b._id }, { $pull: { people: { userId: new Types.ObjectId(personId) } }, $unset: { code: 1 } });
    return this.mine(user, bookingId);
  }

  // ── Whoever travels along ───────────────────────────────────────────────

  async join(user: User, rawCode: string) {
    const code = cleanCode(rawCode);
    const share = code.length === CODE_LENGTH ? await this.shares.findOne({ code }).lean() : null;
    const b = share && (await this.bookings.findById(share.bookingId));
    if (!share || !b || !this.isLive(b)) throw new NotFoundException('This code doesn’t work. Ask for a new one.');
    const me = new Types.ObjectId(String(user._id));
    if (String(b.guestId) === String(me)) throw new BadRequestException('This is your own trip');
    if (share.people.some((p) => String(p.userId) === String(me))) return { bookingId: String(b._id) };

    // Never more people than the stay was booked for. Checked in the write, so two can't take the last place.
    const room = this.room(b);
    const res = room < 1 ? null : await this.shares.updateOne(
      { _id: share._id, code, 'people.userId': { $ne: me }, [`people.${room - 1}`]: { $exists: false } },
      { $push: { people: { userId: me, joinedAt: new Date() } } },
    );
    if (!res?.modifiedCount) throw new BadRequestException('This trip is full: everyone has joined');

    const name = firstName(user.name) || 'Someone';
    await this.notifications.create({
      userId: String(b.guestId), type: NotificationType.BOOKING_REMINDER,
      title: `${name} joined your trip`, message: 'They can now see the address and the arrival guide.',
      fr: { title: `${name} a rejoint votre voyage`, message: 'Cette personne voit maintenant l’adresse et le guide d’arrivée.' },
      link: `/booking/${b._id}`, metadata: { bookingId: String(b._id), propertyId: String(b.propertyId) },
    } as any).catch(() => undefined);
    return { bookingId: String(b._id) };
  }

  async leave(user: User, bookingId: string): Promise<{ left: true }> {
    if (!isValidObjectId(bookingId)) throw new NotFoundException('Trip not found');
    await this.shares.updateOne({ bookingId: new Types.ObjectId(bookingId) }, { $pull: { people: { userId: new Types.ObjectId(String(user._id)) } } });
    return { left: true };
  }

  async joined(user: User) {
    const shares = await this.shares.find({ 'people.userId': new Types.ObjectId(String(user._id)) }).select('bookingId').lean();
    const rows: any[] = await this.bookings
      .find({ _id: { $in: shares.map((s) => s.bookingId) }, status: { $in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] } })
      .sort({ checkIn: -1 }).limit(50).populate('propertyId', PROPERTY).populate('guestId', 'name').lean();
    return rows.filter((b) => b.propertyId).map((b) => this.view(b));
  }

  async trip(user: User, bookingId: string) {
    const me = new Types.ObjectId(String(user._id));
    const ok = isValidObjectId(bookingId) && (await this.shares.exists({ bookingId: new Types.ObjectId(bookingId), 'people.userId': me }));
    if (!ok) throw new ForbiddenException('You are not on this trip');
    const b: any = await this.bookings.findById(bookingId).populate('propertyId', PROPERTY).populate('guestId', 'name').lean();
    if (!b?.propertyId) throw new NotFoundException('Trip not found');
    // Same rules and dates as for the guest who booked
    const guide = await this.hostMessages.getGuideForBooking(bookingId, { _id: b.guestId?._id, role: 'registered_user' } as any).catch(() => null);
    return { ...this.view(b), guide };
  }

  // ── Helpers ─────────────────────────────────────────────────────────────

  /** No price, no phone number, no payment: only what one needs to get there */
  private view(b: any) {
    const p = b.propertyId;
    const live = b.status === BookingStatus.CONFIRMED;
    return {
      bookingId: String(b._id), status: b.status, checkIn: b.checkIn, checkOut: b.checkOut, nights: b.nights,
      bookedBy: firstName(b.guestId?.name),
      guests: (b.guests?.adults ?? 1) + (b.guests?.children ?? 0),
      listing: {
        id: String(p._id), title: p.title, image: p.images?.[0]?.url ?? null, city: p.city ?? null,
        // The stay is over: the address is no longer theirs to see
        address: live ? [p.address, p.neighborhood, p.city].filter(Boolean).join(', ') : null,
        latitude: live ? p.latitude ?? null : null, longitude: live ? p.longitude ?? null : null,
        checkInTime: p.shortTermAmenities?.checkInTime ?? null, checkOutTime: p.shortTermAmenities?.checkOutTime ?? null,
      },
    };
  }

  private isLive(b: Pick<Booking, 'status' | 'paymentStatus' | 'checkOut'>): boolean {
    return b.status === BookingStatus.CONFIRMED && b.paymentStatus === PaymentStatus.PAID && new Date(b.checkOut).getTime() + DAY > Date.now();
  }

  /** How many others can come: everyone on the booking but the one who made it */
  private room(b: Pick<Booking, 'guests'>): number {
    return (b.guests?.adults ?? 1) + (b.guests?.children ?? 0) - 1;
  }

  private async ownBooking(user: User, id: string): Promise<BookingDocument> {
    const b = isValidObjectId(id) ? await this.bookings.findById(id) : null;
    if (!b) throw new NotFoundException('Booking not found');
    if (String(b.guestId) !== String(user._id)) throw new ForbiddenException('This is not your booking');
    return b;
  }
}
