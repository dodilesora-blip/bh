"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var HallBookingsService_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HallBookingsService = exports.HALL_PLATFORM_FEE_RATE = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const wallet_service_1 = require("../payments/services/wallet.service");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const core_1 = require("@nestjs/core");
const camerpay_service_1 = require("../payments/services/camerpay.service");
const team_areas_1 = require("../auth/team-areas");
const property_schema_1 = require("../properties/schemas/property.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const event_hall_1 = require("../properties/event-hall");
const hall_booking_schema_1 = require("./hall-booking.schema");
const hall_pricing_1 = require("./hall-pricing");
const SLOT_WORDS = {
    full_day: { en: 'whole day', fr: 'journée complète' },
    day: { en: 'day', fr: 'journée' },
    evening: { en: 'evening', fr: 'soirée' },
};
const dmy = (date) => date.split('-').reverse().join('/');
const idOf = (v) => String(v?._id ?? v ?? '');
exports.HALL_PLATFORM_FEE_RATE = 0.1;
const PART_WORDS = {
    deposit: { fr: 'acompte' },
    balance: { fr: 'solde' },
    caution: { fr: 'caution' },
};
let HallBookingsService = HallBookingsService_1 = class HallBookingsService {
    bookings;
    properties;
    notifications;
    wallet;
    moduleRef;
    logger = new common_1.Logger(HallBookingsService_1.name);
    constructor(bookings, properties, notifications, wallet, moduleRef) {
        this.bookings = bookings;
        this.properties = properties;
        this.notifications = notifications;
        this.wallet = wallet;
        this.moduleRef = moduleRef;
    }
    async payable(bookingId, part, userId) {
        const b = await this.load(bookingId);
        if (idOf(b.guestId) !== String(userId))
            throw new common_1.ForbiddenException('Only the guest pays this booking');
        if (b.status !== hall_booking_schema_1.HallBookingStatus.ACCEPTED)
            throw new common_1.BadRequestException('The owner must accept the request first');
        if (b.date < (0, hall_pricing_1.todayInCameroon)())
            throw new common_1.BadRequestException('The event date has passed');
        const paid = b.payments ?? {};
        if (paid[part])
            throw new common_1.ConflictException('Already paid');
        if (part === 'balance' && !paid.deposit)
            throw new common_1.BadRequestException('Pay the deposit first');
        const amount = part === 'deposit' ? b.price?.deposit : part === 'balance' ? b.price?.balance : b.price?.caution;
        if (!(Number(amount) > 0))
            throw new common_1.BadRequestException('Nothing to pay for this');
        const p = await this.properties.findById(b.propertyId).select('title').lean().exec();
        const title = String(p?.title ?? 'Salle');
        return { amount: Number(amount), label: `${title} · ${PART_WORDS[part].fr} · ${dmy(b.date)}`, propertyTitle: title };
    }
    async markPaid(bookingId, part, info) {
        if (!mongoose_2.Types.ObjectId.isValid(bookingId))
            return 'not_possible';
        const b = await this.bookings.findById(bookingId).lean().exec();
        if (!b)
            return 'not_possible';
        if (b.payments?.[part]?.checkoutPaymentId === info.checkoutPaymentId)
            return 'already_done';
        if (b.payments?.[part] || b.status !== hall_booking_schema_1.HallBookingStatus.ACCEPTED)
            return 'not_possible';
        const earns = part !== 'caution';
        const platformFee = earns ? Math.round(info.amount * exports.HALL_PLATFORM_FEE_RATE) : 0;
        const hostShare = earns ? info.amount - platformFee : 0;
        const record = {
            amount: info.amount, paidAt: info.paidAt ?? new Date(), checkoutPaymentId: info.checkoutPaymentId,
            method: info.method, providerReference: info.providerReference,
            ...(earns ? { hostShare, platformFee } : {}),
        };
        const set = { [`payments.${part}`]: record };
        if (part === 'caution')
            set.cautionState = 'held';
        const updated = await this.bookings.findOneAndUpdate({ _id: b._id, status: hall_booking_schema_1.HallBookingStatus.ACCEPTED, [`payments.${part}`]: { $exists: false } }, { $set: set, ...(earns ? { $inc: { hostHeld: hostShare } } : {}) }, { new: true }).lean().exec();
        if (!updated)
            return 'not_possible';
        if (earns && hostShare > 0) {
            try {
                await this.wallet?.holdFunds(idOf(b.hostId), hostShare);
            }
            catch (e) {
                this.logger.error(`Hall booking ${bookingId}: hold of ${hostShare} for the owner failed: ${e?.message}`);
            }
        }
        const p = await this.properties.findById(b.propertyId).select('title images').lean().exec();
        const amt = `${info.amount.toLocaleString('fr-FR')} FCFA`;
        const words = {
            deposit: { enT: 'Deposit received', en: 'the deposit', frT: 'Acompte reçu', fr: "l'acompte" },
            balance: { enT: 'Balance received', en: 'the balance', frT: 'Solde reçu', fr: 'le solde' },
            caution: { enT: 'Caution received', en: 'the caution', frT: 'Caution reçue', fr: 'la caution' },
        }[part];
        void this.tell(idOf(b.hostId), notification_schema_1.NotificationType.PAYMENT_RECEIVED, String(b._id), p, { title: words.enT, message: `The guest paid ${words.en} (${amt}) for "${p?.title}" on ${dmy(b.date)}.` }, { title: words.frT, message: `Le client a payé ${words.fr} (${amt}) pour « ${p?.title} » le ${dmy(b.date)}.` }, '/hall-bookings/hosting');
        return 'activated';
    }
    async releasePastEvents() {
        const today = (0, hall_pricing_1.todayInCameroon)();
        const due = await this.bookings
            .find({ status: hall_booking_schema_1.HallBookingStatus.ACCEPTED, date: { $lt: today }, payoutReleasedAt: { $exists: false } })
            .limit(500)
            .lean()
            .exec();
        let released = 0;
        for (const b of due) {
            const claimed = await this.bookings.findOneAndUpdate({ _id: b._id, payoutReleasedAt: { $exists: false } }, { $set: { payoutReleasedAt: new Date(), status: hall_booking_schema_1.HallBookingStatus.COMPLETED } }).lean().exec();
            if (!claimed)
                continue;
            const held = Number(b.hostHeld) || 0;
            if (held > 0 && this.wallet) {
                try {
                    await this.wallet.releaseHeldFunds(idOf(b.hostId), held, `Event hall booking ${dmy(b.date)}`, `HALL-${b._id}`);
                    released++;
                }
                catch (e) {
                    await this.bookings.updateOne({ _id: b._id }, { $unset: { payoutReleasedAt: 1 }, $set: { status: hall_booking_schema_1.HallBookingStatus.ACCEPTED } }).exec();
                    this.logger.error(`Hall booking ${b._id}: payout release failed: ${e?.message}`);
                }
            }
        }
        if (due.length)
            this.logger.log(`Hall events done: ${due.length}, payouts released: ${released}`);
        return released;
    }
    async adminCautions(state = 'open', limit = 100) {
        const filter = state === 'done'
            ? { cautionState: { $in: ['refunded', 'kept', 'partly_kept'] } }
            : { cautionState: { $in: ['held', 'settling'] } };
        const rows = await this.bookings.find(filter)
            .sort(state === 'done' ? { 'cautionSettlement.at': -1 } : { date: 1 })
            .limit(Math.min(Math.max(limit, 1), 300))
            .populate('propertyId', 'title city images')
            .populate('guestId', 'name email phoneNumber profilePicture')
            .populate('hostId', 'name email phoneNumber profilePicture')
            .lean().exec();
        const today = (0, hall_pricing_1.todayInCameroon)();
        return rows.map((b) => ({
            ...b,
            cautionAmount: b.payments?.caution?.amount ?? 0,
            eventPassed: b.date < today || [hall_booking_schema_1.HallBookingStatus.CANCELLED, hall_booking_schema_1.HallBookingStatus.DECLINED].includes(b.status),
        }));
    }
    async settleCaution(id, admin, input) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Hall booking not found');
        const current = await this.bookings.findById(id).lean().exec();
        if (!current)
            throw new common_1.NotFoundException('Hall booking not found');
        const paid = current.payments?.caution;
        if (!paid || current.cautionState !== 'held')
            throw new common_1.ConflictException('There is no caution waiting to be settled on this booking');
        const total = Number(paid.amount) || 0;
        const keep = Math.round(Number(input.keep) || 0);
        if (keep < 0 || keep > total)
            throw new common_1.BadRequestException(`Keep between 0 and ${total} XAF`);
        const reason = input.reason?.trim();
        if (keep > 0 && !reason)
            throw new common_1.BadRequestException('Say why part of the caution is kept (the guest and owner see it)');
        const refund = total - keep;
        if (refund > 0)
            (0, team_areas_1.assertCanRefund)(admin, refund);
        const by = { id: idOf(admin), name: admin?.name ?? admin?.email };
        const claimed = await this.bookings.findOneAndUpdate({ _id: current._id, cautionState: 'held' }, { $set: { cautionState: 'settling' } }, { new: true }).lean().exec();
        if (!claimed)
            throw new common_1.ConflictException('This caution is already being settled');
        const fail = async (msg, err) => {
            await this.bookings.updateOne({ _id: current._id }, {
                $set: { cautionState: 'held', 'cautionSettlement.error': msg, 'cautionSettlement.at': new Date(), 'cautionSettlement.by': by.id },
            }).exec();
            this.logger.error(`Hall booking ${id}: caution refund failed: ${msg}`);
            throw err;
        };
        let via;
        if (refund > 0) {
            const label = `Caution — salle de fête ${dmy(current.date)}`;
            if (paid.method === 'wallet') {
                if (!this.wallet)
                    await fail('Wallet unavailable', new common_1.BadGatewayException('The wallet is not available on this server'));
                try {
                    await this.wallet.creditWallet(idOf(current.guestId), refund, label, `HALL-CAUTION-${current._id}`);
                    via = 'wallet';
                }
                catch (e) {
                    await fail(String(e?.message ?? e).slice(0, 300), new common_1.BadGatewayException(`Wallet refund failed: ${e?.message}`));
                }
            }
            else {
                if (!paid.providerReference) {
                    await fail('No CamerPay reference', new common_1.BadRequestException('No CamerPay reference on this caution payment. Refund it in CamerPay first.'));
                }
                const camerPay = this.moduleRef?.get(camerpay_service_1.CamerPayService, { strict: false });
                if (!camerPay)
                    await fail('CamerPay unavailable', new common_1.BadGatewayException('CamerPay is not available on this server'));
                try {
                    await camerPay.refundPayment(paid.providerReference, refund, input.note?.trim() || 'HoroHouse caution refund');
                    via = 'camerpay';
                }
                catch (e) {
                    const msg = String(e?.message ?? e).slice(0, 300);
                    await fail(msg, new common_1.BadGatewayException(`CamerPay refused the refund: ${msg}`));
                }
            }
        }
        if (keep > 0 && this.wallet) {
            try {
                await this.wallet.creditWallet(idOf(current.hostId), keep, `Caution kept for damage — ${dmy(current.date)}`, `HALL-DAMAGE-${current._id}`);
            }
            catch (e) {
                this.logger.error(`Hall booking ${id}: crediting ${keep} XAF kept from the caution to the owner failed: ${e?.message}`);
            }
        }
        const state = keep === 0 ? 'refunded' : refund === 0 ? 'kept' : 'partly_kept';
        const settlement = { refunded: refund, kept: keep, reason, note: input.note?.trim() || undefined, via, at: new Date(), by: by.id, byName: by.name };
        const done = await this.bookings.findByIdAndUpdate(current._id, { $set: { cautionState: state, cautionSettlement: settlement } }, { new: true }).lean().exec();
        this.logger.log(`Hall booking ${id}: caution settled by ${by.id} — refunded ${refund}, kept ${keep}`);
        const p = await this.properties.findById(current.propertyId).select('title images').lean().exec();
        const xaf = (n) => `${n.toLocaleString('fr-FR')} FCFA`;
        const why = reason ? ` Reason: ${reason}` : '';
        const pourquoi = reason ? ` Motif : ${reason}` : '';
        void this.tell(idOf(current.guestId), notification_schema_1.NotificationType.REFUND_PROCESSED, String(current._id), p, keep === 0
            ? { title: 'Caution refunded', message: `Your caution of ${xaf(refund)} for "${p?.title}" is on its way back to you.` }
            : { title: refund ? 'Caution partly refunded' : 'Caution kept', message: `${refund ? `${xaf(refund)} of your caution is on its way back; ` : ''}${xaf(keep)} was kept for damage at "${p?.title}".${why}` }, keep === 0
            ? { title: 'Caution remboursée', message: `Votre caution de ${xaf(refund)} pour « ${p?.title} » vous est rendue.` }
            : { title: refund ? 'Caution remboursée en partie' : 'Caution retenue', message: `${refund ? `${xaf(refund)} de votre caution vous sont rendus ; ` : ''}${xaf(keep)} ont été retenus pour des dégâts à « ${p?.title} ».${pourquoi}` });
        if (keep > 0) {
            void this.tell(idOf(current.hostId), notification_schema_1.NotificationType.PAYMENT_RECEIVED, String(current._id), p, { title: 'Damage compensation', message: `${xaf(keep)} from the guest's caution was added to your wallet for "${p?.title}".${why}` }, { title: 'Dédommagement reçu', message: `${xaf(keep)} de la caution du client ont été ajoutés à votre portefeuille pour « ${p?.title} ».${pourquoi}` }, '/host/withdraw');
        }
        return done;
    }
    async taken(propertyId, from, days = 120) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.NotFoundException('Hall not found');
        const start = from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : (0, hall_pricing_1.todayInCameroon)();
        const end = (0, hall_pricing_1.addDays)(start, Math.min(Math.max(days, 1), 400));
        const rows = await this.bookings
            .find({ propertyId: new mongoose_2.Types.ObjectId(propertyId), status: { $in: hall_booking_schema_1.HOLDING_STATUSES }, date: { $gte: start, $lt: end } })
            .select('date slot')
            .lean()
            .exec();
        return rows.map((r) => ({ date: r.date, slot: r.slot }));
    }
    async request(input, user) {
        const guestId = idOf(user);
        if (!mongoose_2.Types.ObjectId.isValid(input.propertyId))
            throw new common_1.NotFoundException('Hall not found');
        const p = await this.properties.findById(input.propertyId).lean().exec();
        if (!p || p.listingType !== property_schema_1.ListingType.EVENT_HALL)
            throw new common_1.NotFoundException('Hall not found');
        if (!p.isActive || p.approvalStatus !== property_schema_1.ApprovalStatus.APPROVED)
            throw new common_1.BadRequestException('This hall is not open for bookings');
        const hostId = idOf(p.ownerId);
        if (hostId === guestId)
            throw new common_1.BadRequestException('You can’t book your own hall');
        const hall = (0, event_hall_1.cleanEventHall)(p.eventHall);
        if (!event_hall_1.HALL_SLOTS.includes(input.slot) || !hall.slots[input.slot]?.enabled) {
            throw new common_1.BadRequestException('This hall isn’t offered for that slot');
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date))
            throw new common_1.BadRequestException('Pick a date');
        const earliest = (0, hall_pricing_1.addDays)((0, hall_pricing_1.todayInCameroon)(), hall.minNoticeDays ?? 0);
        if (input.date < earliest) {
            throw new common_1.BadRequestException(`This hall must be booked at least ${hall.minNoticeDays ?? 0} day(s) ahead`);
        }
        const guests = Math.round(Number(input.guests));
        const max = Math.max(hall.seated, hall.standing ?? 0);
        if (!(guests >= 1))
            throw new common_1.BadRequestException('Give the number of guests');
        if (guests > max)
            throw new common_1.BadRequestException(`This hall holds up to ${max} guests`);
        await this.assertFree(input.propertyId, input.date, input.slot);
        const { price, extras, unknownExtras } = (0, hall_pricing_1.priceHall)(hall, input.date, input.slot, input.extras ?? []);
        if (unknownExtras.length)
            throw new common_1.BadRequestException(`Unknown option: ${unknownExtras.join(', ')}`);
        const eventType = event_hall_1.HALL_EVENT_TYPES.includes(input.eventType) ? input.eventType : 'other';
        const open = await this.bookings.exists({
            propertyId: p._id, guestId: new mongoose_2.Types.ObjectId(guestId), date: input.date, slot: input.slot, status: hall_booking_schema_1.HallBookingStatus.REQUESTED,
        });
        if (open)
            throw new common_1.ConflictException('You already asked for this date and slot');
        const created = await this.bookings.create({
            propertyId: p._id,
            guestId: new mongoose_2.Types.ObjectId(guestId),
            hostId: new mongoose_2.Types.ObjectId(hostId),
            date: input.date,
            slot: input.slot,
            guests,
            eventType,
            extras,
            message: String(input.message ?? '').trim().slice(0, 1000),
            price,
            status: hall_booking_schema_1.HallBookingStatus.REQUESTED,
        });
        const name = String(user.name ?? '').trim();
        void this.tell(hostId, notification_schema_1.NotificationType.BOOKING_REQUEST, String(created._id), p, { title: 'New request for your hall', message: `${name || 'A guest'} asks for "${p.title}" on ${dmy(input.date)} (${SLOT_WORDS[input.slot].en}), ${guests} guests.` }, { title: 'Nouvelle demande pour votre salle', message: `${name || 'Un client'} demande « ${p.title} » le ${dmy(input.date)} (${SLOT_WORDS[input.slot].fr}), ${guests} invités.` }, '/hall-bookings/hosting');
        return created.toObject();
    }
    mine(user) {
        return this.bookings
            .find({ guestId: new mongoose_2.Types.ObjectId(idOf(user)) })
            .sort({ createdAt: -1 })
            .populate('propertyId', 'title city neighborhood images eventHall')
            .lean()
            .exec();
    }
    hosting(user) {
        return this.bookings
            .find({ hostId: new mongoose_2.Types.ObjectId(idOf(user)) })
            .sort({ date: 1, createdAt: -1 })
            .populate('propertyId', 'title city neighborhood images')
            .populate('guestId', 'name profilePicture')
            .lean()
            .exec();
    }
    async findOne(id, user) {
        const b = await this.load(id);
        this.assertParty(b, user);
        return this.bookings
            .findById(b._id)
            .populate('propertyId', 'title city neighborhood images eventHall')
            .populate('guestId', 'name profilePicture')
            .populate('hostId', 'name profilePicture')
            .lean()
            .exec();
    }
    async accept(id, user) {
        const b = await this.load(id);
        this.assertHost(b, user);
        if (b.status !== hall_booking_schema_1.HallBookingStatus.REQUESTED)
            throw new common_1.BadRequestException('This request was already answered');
        await this.assertFree(String(b.propertyId), b.date, b.slot);
        const updated = await this.bookings
            .findOneAndUpdate({ _id: b._id, status: hall_booking_schema_1.HallBookingStatus.REQUESTED }, { status: hall_booking_schema_1.HallBookingStatus.ACCEPTED, answeredAt: new Date() }, { new: true })
            .lean()
            .exec();
        if (!updated)
            throw new common_1.ConflictException('This request was already answered');
        const others = await this.bookings
            .find({ propertyId: b.propertyId, date: b.date, status: hall_booking_schema_1.HallBookingStatus.REQUESTED, _id: { $ne: b._id } })
            .lean()
            .exec();
        const p = await this.properties.findById(b.propertyId).select('title images').lean().exec();
        for (const o of others.filter((o) => (0, hall_pricing_1.slotsClash)(o.slot, b.slot))) {
            await this.bookings.updateOne({ _id: o._id, status: hall_booking_schema_1.HallBookingStatus.REQUESTED }, {
                status: hall_booking_schema_1.HallBookingStatus.DECLINED, declineReason: 'Date taken', answeredAt: new Date(),
            }).exec();
            void this.tell(idOf(o.guestId), notification_schema_1.NotificationType.BOOKING_REJECTED, String(o._id), p, { title: 'Date no longer available', message: `"${p?.title}" is booked on ${dmy(o.date)}. Try another date.` }, { title: 'Date plus disponible', message: `« ${p?.title} » est réservée le ${dmy(o.date)}. Essayez une autre date.` });
        }
        const deposit = Number(b.price?.deposit) || 0;
        void this.tell(idOf(b.guestId), notification_schema_1.NotificationType.BOOKING_CONFIRMED, String(b._id), p, { title: 'Your request was accepted', message: `"${p?.title}" is yours on ${dmy(b.date)}. Next: a deposit of ${deposit.toLocaleString('fr-FR')} FCFA.` }, { title: 'Votre demande est acceptée', message: `« ${p?.title} » est à vous le ${dmy(b.date)}. Prochaine étape : un acompte de ${deposit.toLocaleString('fr-FR')} FCFA.` });
        return updated;
    }
    async decline(id, reason, user) {
        const b = await this.load(id);
        this.assertHost(b, user);
        if (b.status !== hall_booking_schema_1.HallBookingStatus.REQUESTED)
            throw new common_1.BadRequestException('This request was already answered');
        const why = String(reason ?? '').trim().slice(0, 500);
        const updated = await this.bookings
            .findByIdAndUpdate(b._id, { status: hall_booking_schema_1.HallBookingStatus.DECLINED, declineReason: why || undefined, answeredAt: new Date() }, { new: true })
            .lean()
            .exec();
        const p = await this.properties.findById(b.propertyId).select('title images').lean().exec();
        void this.tell(idOf(b.guestId), notification_schema_1.NotificationType.BOOKING_REJECTED, String(b._id), p, { title: 'Your request was declined', message: `"${p?.title}" isn’t available on ${dmy(b.date)}${why ? `: ${why}` : '.'}` }, { title: 'Votre demande est refusée', message: `« ${p?.title} » n’est pas disponible le ${dmy(b.date)}${why ? ` : ${why}` : '.'}` });
        return updated;
    }
    async cancel(id, reason, user) {
        const b = await this.load(id);
        const by = this.assertParty(b, user);
        if (![hall_booking_schema_1.HallBookingStatus.REQUESTED, hall_booking_schema_1.HallBookingStatus.ACCEPTED].includes(b.status)) {
            throw new common_1.BadRequestException('This booking can’t be cancelled any more');
        }
        if (Object.keys(b.payments ?? {}).length > 0 && by !== 'admin') {
            throw new common_1.BadRequestException('A payment was made on this booking. Contact HoroHouse support to cancel it.');
        }
        const why = String(reason ?? '').trim().slice(0, 500);
        const updated = await this.bookings
            .findByIdAndUpdate(b._id, { status: hall_booking_schema_1.HallBookingStatus.CANCELLED, cancelReason: why || undefined, cancelledBy: by === 'host' ? 'host' : 'guest' }, { new: true })
            .lean()
            .exec();
        const p = await this.properties.findById(b.propertyId).select('title images').lean().exec();
        const other = by === 'host' ? idOf(b.guestId) : idOf(b.hostId);
        void this.tell(other, notification_schema_1.NotificationType.BOOKING_CANCELLED, String(b._id), p, { title: 'Booking cancelled', message: `The booking of "${p?.title}" on ${dmy(b.date)} was cancelled${why ? `: ${why}` : '.'}` }, { title: 'Réservation annulée', message: `La réservation de « ${p?.title} » le ${dmy(b.date)} est annulée${why ? ` : ${why}` : '.'}` }, by === 'host' ? undefined : '/hall-bookings/hosting');
        return updated;
    }
    async load(id) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Booking not found');
        const b = await this.bookings.findById(id).lean().exec();
        if (!b)
            throw new common_1.NotFoundException('Booking not found');
        return b;
    }
    assertHost(b, user) {
        if (idOf(b.hostId) !== idOf(user) && user.role !== user_schema_1.UserRole.ADMIN)
            throw new common_1.ForbiddenException('Only the hall’s owner can answer');
    }
    assertParty(b, user) {
        if (idOf(b.guestId) === idOf(user))
            return 'guest';
        if (idOf(b.hostId) === idOf(user))
            return 'host';
        if (user.role === user_schema_1.UserRole.ADMIN)
            return 'admin';
        throw new common_1.ForbiddenException('Not your booking');
    }
    async assertFree(propertyId, date, slot) {
        const held = await this.bookings
            .find({ propertyId: new mongoose_2.Types.ObjectId(propertyId), date, status: { $in: hall_booking_schema_1.HOLDING_STATUSES } })
            .select('slot')
            .lean()
            .exec();
        if (held.some((h) => (0, hall_pricing_1.slotsClash)(h.slot, slot)))
            throw new common_1.ConflictException('This date and slot are already booked');
    }
    async tell(userId, type, bookingId, property, en, fr, link) {
        if (!this.notifications || !mongoose_2.Types.ObjectId.isValid(userId))
            return;
        try {
            await this.notifications.create({
                userId, type, ...en,
                link: link ?? `/hall-bookings/${bookingId}`,
                metadata: { hallBookingId: bookingId, propertyId: idOf(property?._id) },
            }, fr);
        }
        catch (e) {
            this.logger.error(`Hall booking ${bookingId}: notice to ${userId} failed: ${e?.message}`);
        }
    }
};
exports.HallBookingsService = HallBookingsService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_DAY_AT_6AM, { name: 'hall-payouts', timeZone: 'Africa/Douala' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HallBookingsService.prototype, "releasePastEvents", null);
exports.HallBookingsService = HallBookingsService = HallBookingsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(hall_booking_schema_1.HallBooking.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(2, (0, common_1.Optional)()),
    __param(3, (0, common_1.Optional)()),
    __param(3, (0, common_1.Inject)((0, common_1.forwardRef)(() => wallet_service_1.WalletService))),
    __param(4, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, notifications_service_1.NotificationsService,
        wallet_service_1.WalletService,
        core_1.ModuleRef])
], HallBookingsService);
//# sourceMappingURL=hall-bookings.service.js.map