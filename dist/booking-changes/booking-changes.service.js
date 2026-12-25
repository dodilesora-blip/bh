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
var BookingChangesService_1;
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BookingChangesService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const bookings_service_1 = require("../bookings/bookings.service");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const host_payouts_service_1 = require("../payments/services/host-payouts.service");
const co_hosts_service_1 = require("../co-hosts/co-hosts.service");
const payments_service_1 = require("../payments/services/payments.service");
const property_schema_1 = require("../properties/schemas/property.schema");
const booking_date_change_schema_1 = require("./schemas/booking-date-change.schema");
const HOST_REPLY_MS = 48 * 3_600_000;
const GUEST_PAY_MS = 24 * 3_600_000;
const STUCK_AFTER_MS = 30 * 60_000;
const MIN_CHARGE = 100;
const OPEN = [booking_date_change_schema_1.DateChangeStatus.PENDING, booking_date_change_schema_1.DateChangeStatus.AWAITING_PAYMENT, booking_date_change_schema_1.DateChangeStatus.APPLYING];
const idOf = (user) => String(user._id ?? user.id);
const day = (d) => new Date(d).toISOString().split('T')[0];
let BookingChangesService = BookingChangesService_1 = class BookingChangesService {
    changeModel;
    bookingModel;
    propertyModel;
    bookings;
    payments;
    payouts;
    notifications;
    coHosts;
    logger = new common_1.Logger(BookingChangesService_1.name);
    running = false;
    constructor(changeModel, bookingModel, propertyModel, bookings, payments, payouts, notifications, coHosts) {
        this.changeModel = changeModel;
        this.bookingModel = bookingModel;
        this.propertyModel = propertyModel;
        this.bookings = bookings;
        this.payments = payments;
        this.payouts = payouts;
        this.notifications = notifications;
        this.coHosts = coHosts;
    }
    async preview(user, dto) {
        const booking = await this.findBooking(dto.bookingId);
        this.assertGuest(booking, user);
        this.assertChangeable(booking);
        const { checkIn, checkOut } = this.parseDates(dto.checkIn, dto.checkOut);
        if (checkIn.getTime() === new Date(booking.checkIn).getTime() && checkOut.getTime() === new Date(booking.checkOut).getTime()) {
            throw new common_1.BadRequestException('These are already your dates');
        }
        const { nights, priceBreakdown } = await this.bookings.quoteStayChange(booking, checkIn, checkOut);
        const currentTotal = booking.priceBreakdown.totalAmount;
        const difference = priceBreakdown.totalAmount - currentTotal;
        const refundAmount = difference < 0 ? await this.bookings.refundForCheaperStay(booking, -difference) : 0;
        return {
            checkIn,
            checkOut,
            nights,
            priceBreakdown,
            currentTotal,
            newTotal: priceBreakdown.totalAmount,
            difference,
            amountDue: difference >= MIN_CHARGE ? difference : 0,
            refundAmount,
        };
    }
    async request(user, dto) {
        const quote = await this.preview(user, dto);
        const booking = await this.findBooking(dto.bookingId);
        const checkInDay = new Date(booking.checkIn);
        checkInDay.setUTCHours(0, 0, 0, 0);
        let change;
        try {
            change = await this.changeModel.create({
                bookingId: booking._id,
                guestId: booking.guestId,
                hostId: booking.hostId,
                previousCheckIn: booking.checkIn,
                previousCheckOut: booking.checkOut,
                previousTotal: quote.currentTotal,
                checkIn: quote.checkIn,
                checkOut: quote.checkOut,
                nights: quote.nights,
                priceBreakdown: quote.priceBreakdown,
                amountDue: quote.amountDue,
                refundAmount: quote.refundAmount,
                guestNote: dto.note,
                expiresAt: new Date(Math.min(Date.now() + HOST_REPLY_MS, checkInDay.getTime())),
            });
        }
        catch (err) {
            if (err?.code === 11000)
                throw new common_1.ConflictException('You already have a date change waiting on this booking');
            throw err;
        }
        await this.notify(String(booking.hostId), {
            title: 'A guest wants to change their dates',
            message: `They’d like to stay ${day(quote.checkIn)} to ${day(quote.checkOut)} instead. Accept or decline within 48 hours.`,
            fr: { title: 'Un voyageur souhaite changer ses dates', message: `Il souhaite séjourner du ${day(quote.checkIn)} au ${day(quote.checkOut)} à la place. Acceptez ou refusez sous 48 heures.` },
            link: `/host/booking/${booking._id}`,
            metadata: { bookingId: String(booking._id), propertyId: String(booking.propertyId) },
        });
        void this.notifications.emailHost?.('date_change', String(booking._id), {
            newCheckIn: quote.checkIn,
            newCheckOut: quote.checkOut,
            priceDifference: quote.amountDue > 0 ? quote.amountDue : -(quote.refundAmount ?? 0),
        });
        await this.coHosts.notifyCoHosts(booking.propertyId, {
            type: notification_schema_1.NotificationType.BOOKING_DATE_CHANGE,
            title: 'A guest wants to change their dates',
            message: `They’d like to stay ${day(quote.checkIn)} to ${day(quote.checkOut)} instead.`,
            fr: { title: 'Un voyageur souhaite changer ses dates', message: `Il souhaite séjourner du ${day(quote.checkIn)} au ${day(quote.checkOut)} à la place.` },
            link: `/host/booking/${booking._id}`,
            metadata: { bookingId: String(booking._id), propertyId: String(booking.propertyId) },
        });
        return change;
    }
    async cancel(user, changeId) {
        const change = await this.findChange(changeId);
        if (String(change.guestId) !== idOf(user))
            throw new common_1.ForbiddenException('This is not your booking');
        const closed = await this.closeIfOpen(changeId, booking_date_change_schema_1.DateChangeStatus.CANCELLED);
        if (!closed)
            throw new common_1.ConflictException('This request can no longer be withdrawn');
        if (change.status === booking_date_change_schema_1.DateChangeStatus.PENDING) {
            await this.notify(String(change.hostId), {
                title: 'Date change withdrawn',
                message: 'The guest withdrew their request. The booking keeps its original dates.',
                fr: { title: 'Changement de dates retiré', message: 'Le voyageur a retiré sa demande. La réservation garde ses dates initiales.' },
                link: `/host/booking/${change.bookingId}`,
                metadata: { bookingId: String(change.bookingId) },
            });
        }
        return closed;
    }
    async forBooking(user, bookingId) {
        const booking = await this.findBooking(bookingId);
        const isGuest = String(booking.guestId) === idOf(user);
        const isHost = String(booking.hostId) === idOf(user);
        if (!isGuest && !isHost && user.role !== 'admin' && !(await this.coHosts.isActive(idOf(user), booking.propertyId))) {
            throw new common_1.ForbiddenException('This is not your booking');
        }
        const latest = await this.changeModel.findOne({ bookingId: booking._id }).sort({ createdAt: -1 }).lean();
        return {
            change: latest,
            canRequest: isGuest && this.isChangeable(booking) && !latest?.active,
        };
    }
    async accept(user, changeId) {
        const change = await this.findChange(changeId);
        const booking = await this.findBooking(String(change.bookingId));
        const isCoHost = await this.assertHost(change, booking, user);
        if (change.status !== booking_date_change_schema_1.DateChangeStatus.PENDING)
            throw new common_1.ConflictException('This request has already been answered');
        if (change.expiresAt.getTime() <= Date.now())
            throw new common_1.ConflictException('This request has expired');
        if (isCoHost && change.refundAmount > 0) {
            throw new common_1.ForbiddenException('This change refunds the guest, so the listing’s host has to accept it');
        }
        this.assertChangeable(booking);
        await this.bookings.quoteStayChange(booking, change.checkIn, change.checkOut);
        if (change.amountDue > 0) {
            const waiting = await this.changeModel.findOneAndUpdate({ _id: changeId, status: booking_date_change_schema_1.DateChangeStatus.PENDING }, { $set: { status: booking_date_change_schema_1.DateChangeStatus.AWAITING_PAYMENT, expiresAt: new Date(Date.now() + GUEST_PAY_MS) } }, { new: true });
            if (!waiting)
                throw new common_1.ConflictException('This request has already been answered');
            await this.notify(String(change.guestId), {
                title: 'Your host accepted the new dates',
                message: `Pay the ${change.amountDue} ${booking.currency ?? 'XAF'} difference within 24 hours to confirm them.`,
                fr: { title: 'Votre hôte a accepté les nouvelles dates', message: `Payez la différence de ${change.amountDue} ${booking.currency ?? 'XAF'} sous 24 heures pour les confirmer.` },
                link: `/booking/${booking._id}`,
                metadata: { bookingId: String(booking._id), propertyId: String(booking.propertyId) },
            });
            return waiting;
        }
        const claimed = await this.changeModel.findOneAndUpdate({ _id: changeId, status: booking_date_change_schema_1.DateChangeStatus.PENDING }, { $set: { status: booking_date_change_schema_1.DateChangeStatus.APPLYING } }, { new: true });
        if (!claimed)
            throw new common_1.ConflictException('This request has already been answered');
        if (claimed.refundAmount > 0) {
            const back = () => this.changeModel.updateOne({ _id: changeId, status: booking_date_change_schema_1.DateChangeStatus.APPLYING }, { $set: { status: booking_date_change_schema_1.DateChangeStatus.PENDING } });
            let refunded = false;
            try {
                refunded = await this.payments.processBookingRefund(String(booking._id), claimed.refundAmount, 'Date change', 'date_change');
            }
            catch (err) {
                await back();
                throw new common_1.BadGatewayException(`The guest’s refund did not go through, so the dates were not changed: ${err?.message ?? err}`);
            }
            if (!refunded) {
                await back();
                throw new common_1.BadGatewayException('The guest’s refund did not go through, so the dates were not changed.');
            }
        }
        return this.finish(claimed, booking);
    }
    async decline(user, changeId, reason) {
        const change = await this.findChange(changeId);
        await this.assertHost(change, await this.findBooking(String(change.bookingId)), user);
        const declined = await this.changeModel.findOneAndUpdate({ _id: changeId, status: booking_date_change_schema_1.DateChangeStatus.PENDING }, { $set: { status: booking_date_change_schema_1.DateChangeStatus.DECLINED, active: false, declineReason: reason } }, { new: true });
        if (!declined)
            throw new common_1.ConflictException('This request has already been answered');
        await this.notify(String(change.guestId), {
            title: 'Your host declined the new dates',
            message: `Your booking keeps its original dates.${reason ? ` ${reason}` : ''}`,
            fr: { title: 'Votre hôte a refusé les nouvelles dates', message: `Votre réservation garde ses dates initiales.${reason ? ` ${reason}` : ''}` },
            link: `/booking/${change.bookingId}`,
            metadata: { bookingId: String(change.bookingId) },
        });
        return declined;
    }
    async payable(userId, changeId) {
        const change = await this.findChange(changeId);
        if (String(change.guestId) !== String(userId))
            throw new common_1.ForbiddenException('This is not your booking');
        if (change.status !== booking_date_change_schema_1.DateChangeStatus.AWAITING_PAYMENT || change.expiresAt.getTime() <= Date.now() || !(change.amountDue > 0)) {
            throw new common_1.ConflictException('This date change is no longer waiting for payment');
        }
        const booking = await this.findBooking(String(change.bookingId));
        this.assertChangeable(booking);
        const property = await this.propertyModel.findById(booking.propertyId).select('title').lean();
        return { change, title: property?.title ?? '' };
    }
    async applyPaid(changeId, payment) {
        const change = await this.findChange(changeId);
        if (change.status === booking_date_change_schema_1.DateChangeStatus.APPLIED)
            return { ok: true, checkOut: change.checkOut };
        const booking = await this.findBooking(String(change.bookingId));
        if (!this.isChangeable(booking))
            return { ok: false, reason: 'the booking can no longer be changed' };
        try {
            await this.bookings.quoteStayChange(booking, change.checkIn, change.checkOut);
        }
        catch (err) {
            return { ok: false, reason: String(err?.message ?? err) };
        }
        let claimed;
        try {
            claimed = await this.changeModel.findOneAndUpdate({
                _id: changeId,
                status: { $in: [booking_date_change_schema_1.DateChangeStatus.AWAITING_PAYMENT, booking_date_change_schema_1.DateChangeStatus.EXPIRED, booking_date_change_schema_1.DateChangeStatus.APPLYING] },
            }, { $set: { status: booking_date_change_schema_1.DateChangeStatus.APPLYING, active: true } }, { new: true });
        }
        catch (err) {
            if (err?.code === 11000)
                return { ok: false, reason: 'another date change is open on this booking' };
            throw err;
        }
        if (!claimed)
            return { ok: false, reason: `the request is ${change.status}` };
        await this.payments.recordDateChangePayment(booking, payment);
        const firstTime = await this.changeModel.findOneAndUpdate({ _id: changeId, holdAdded: { $ne: true } }, { $set: { holdAdded: true } });
        if (firstTime) {
            const property = await this.propertyModel.findById(booking.propertyId).select('shortTermAmenities.checkInTime').lean();
            await this.payouts.addToHold({
                bookingId: String(booking._id),
                hostId: String(booking.hostId),
                amount: this.payments.hostShareOf(payment.amount),
                checkIn: change.checkIn,
                checkInTime: (0, host_payouts_service_1.checkInTimeOf)(property),
            });
        }
        await this.finish(claimed, booking);
        return { ok: true, checkOut: change.checkOut };
    }
    async runJob() {
        if (this.running)
            return;
        this.running = true;
        try {
            await this.expireOverdue();
            await this.alertStuck();
        }
        catch (err) {
            this.logger.error(`expire-date-changes failed: ${err?.message}`, err?.stack);
        }
        finally {
            this.running = false;
        }
    }
    async expireOverdue(batchSize = 200) {
        const due = await this.changeModel
            .find({ status: { $in: [booking_date_change_schema_1.DateChangeStatus.PENDING, booking_date_change_schema_1.DateChangeStatus.AWAITING_PAYMENT] }, expiresAt: { $lte: new Date() } })
            .limit(batchSize);
        let expired = 0;
        for (const change of due) {
            if (!(await this.closeIfOpen(String(change._id), booking_date_change_schema_1.DateChangeStatus.EXPIRED)))
                continue;
            expired++;
            await this.notify(String(change.guestId), {
                title: 'Your date change expired',
                message: change.status === booking_date_change_schema_1.DateChangeStatus.PENDING
                    ? 'Your host didn’t answer in time. Your booking keeps its original dates.'
                    : 'The difference wasn’t paid in time. Your booking keeps its original dates.',
                fr: { title: 'Votre changement de dates a expiré', message: change.status === booking_date_change_schema_1.DateChangeStatus.PENDING ? "Votre hôte n'a pas répondu à temps. Votre réservation garde ses dates initiales." : "La différence n'a pas été payée à temps. Votre réservation garde ses dates initiales." },
                link: `/booking/${change.bookingId}`,
                metadata: { bookingId: String(change.bookingId) },
            });
        }
        return expired;
    }
    async alertStuck() {
        const stuck = await this.changeModel.find({
            status: booking_date_change_schema_1.DateChangeStatus.APPLYING,
            updatedAt: { $lte: new Date(Date.now() - STUCK_AFTER_MS) },
            stuckAlertedAt: { $exists: false },
        }).limit(50);
        for (const change of stuck) {
            await this.notifications.notifyAdmins({
                title: 'Date change stuck',
                message: `The date change on booking ${change.bookingId} stopped half-way. Check CamerPay and the booking’s dates.`,
                metadata: { bookingId: String(change.bookingId), changeId: String(change._id) },
            });
            await this.changeModel.updateOne({ _id: change._id }, { $set: { stuckAlertedAt: new Date() } });
        }
    }
    async finish(change, booking) {
        const moved = await this.bookingModel.updateOne({ _id: booking._id, status: booking_schema_1.BookingStatus.CONFIRMED }, {
            $set: {
                checkIn: change.checkIn,
                checkOut: change.checkOut,
                nights: change.nights,
                priceBreakdown: change.priceBreakdown,
            },
        });
        if (!moved.matchedCount) {
            await this.notifications.notifyAdmins({
                title: 'Date change could not be applied',
                message: `Booking ${booking._id} was closed while its date change was being applied. Check its payments.`,
                metadata: { bookingId: String(booking._id), changeId: String(change._id) },
            });
        }
        const property = await this.propertyModel.findById(booking.propertyId).select('shortTermAmenities.checkInTime').lean();
        await this.payouts.reschedule(String(booking._id), change.checkIn, (0, host_payouts_service_1.checkInTimeOf)(property));
        const done = await this.changeModel.findByIdAndUpdate(change._id, { $set: { status: booking_date_change_schema_1.DateChangeStatus.APPLIED, active: false, appliedAt: new Date() } }, { new: true });
        const when = `${day(change.checkIn)} to ${day(change.checkOut)}`;
        const metadata = { bookingId: String(booking._id), propertyId: String(booking.propertyId) };
        await this.notify(String(booking.guestId), {
            title: 'Your new dates are confirmed',
            message: `Your stay is now ${when}.`,
            fr: { title: 'Vos nouvelles dates sont confirmées', message: `Votre séjour est maintenant du ${day(change.checkIn)} au ${day(change.checkOut)}.` },
            link: `/booking/${booking._id}`,
            metadata,
        });
        await this.notify(String(booking.hostId), {
            title: 'Booking dates changed',
            message: `This stay is now ${when}.`,
            fr: { title: 'Dates de réservation modifiées', message: `Ce séjour est maintenant du ${day(change.checkIn)} au ${day(change.checkOut)}.` },
            link: `/host/booking/${booking._id}`,
            metadata,
        });
        return done;
    }
    closeIfOpen(changeId, status) {
        return this.changeModel.findOneAndUpdate({ _id: changeId, status: { $in: OPEN.filter((s) => s !== booking_date_change_schema_1.DateChangeStatus.APPLYING) } }, { $set: { status, active: false } }, { new: true });
    }
    isChangeable(booking) {
        const checkInDay = new Date(booking.checkIn);
        checkInDay.setUTCHours(0, 0, 0, 0);
        return booking.status === booking_schema_1.BookingStatus.CONFIRMED
            && booking.paymentStatus === booking_schema_1.PaymentStatus.PAID
            && checkInDay.getTime() > Date.now();
    }
    assertChangeable(booking) {
        if (!this.isChangeable(booking)) {
            throw new common_1.BadRequestException('Dates can only be changed on a paid, confirmed booking before check-in day');
        }
    }
    assertGuest(booking, user) {
        if (String(booking.guestId) !== idOf(user))
            throw new common_1.ForbiddenException('Only the guest can change the dates');
    }
    async assertHost(change, booking, user) {
        if (String(change.hostId) === idOf(user))
            return false;
        if (await this.coHosts.isActive(idOf(user), booking.propertyId))
            return true;
        throw new common_1.ForbiddenException('This is not your booking');
    }
    parseDates(checkInRaw, checkOutRaw) {
        const checkIn = new Date(checkInRaw);
        const checkOut = new Date(checkOutRaw);
        if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime()))
            throw new common_1.BadRequestException('Invalid dates');
        return { checkIn, checkOut };
    }
    async findBooking(bookingId) {
        if (!(0, mongoose_2.isValidObjectId)(bookingId))
            throw new common_1.NotFoundException('Booking not found');
        const booking = await this.bookingModel.findById(bookingId);
        if (!booking)
            throw new common_1.NotFoundException('Booking not found');
        return booking;
    }
    async findChange(changeId) {
        if (!(0, mongoose_2.isValidObjectId)(changeId))
            throw new common_1.NotFoundException('Request not found');
        const change = await this.changeModel.findById(changeId);
        if (!change)
            throw new common_1.NotFoundException('Request not found');
        return change;
    }
    async notify(userId, params) {
        try {
            await this.notifications.create({ userId, type: notification_schema_1.NotificationType.BOOKING_DATE_CHANGE, ...params });
        }
        catch (err) {
            this.logger.warn(`Notification to ${userId} failed: ${err?.message}`);
        }
    }
};
exports.BookingChangesService = BookingChangesService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_10_MINUTES, { name: 'expire-date-changes' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], BookingChangesService.prototype, "runJob", null);
exports.BookingChangesService = BookingChangesService = BookingChangesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(booking_date_change_schema_1.BookingDateChange.name)),
    __param(1, (0, mongoose_1.InjectModel)(booking_schema_1.Booking.name)),
    __param(2, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, bookings_service_1.BookingsService,
        payments_service_1.PaymentsService,
        host_payouts_service_1.HostPayoutsService,
        notifications_service_1.NotificationsService,
        co_hosts_service_1.CoHostsService])
], BookingChangesService);
//# sourceMappingURL=booking-changes.service.js.map