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
var HostPayoutsService_1;
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HostPayoutsService = exports.checkInTimeOf = void 0;
exports.payoutReleaseAt = payoutReleaseAt;
const common_1 = require("@nestjs/common");
const host_plans_service_1 = require("../../host-plans/host-plans.service");
const config_1 = require("@nestjs/config");
const schedule_1 = require("@nestjs/schedule");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const booking_schema_1 = require("../../bookings/schema/booking.schema");
const notifications_service_1 = require("../../notifications/notifications.service");
const notification_schema_1 = require("../../notifications/schemas/notification.schema");
const wallet_service_1 = require("./wallet.service");
const DEFAULT_HOLD_HOURS = 24;
const DEFAULT_CHECK_IN_MINUTES = 14 * 60;
const WAT_OFFSET_MINUTES = 60;
const checkInTimeOf = (property) => property?.shortTermAmenities?.checkInTime;
exports.checkInTimeOf = checkInTimeOf;
function payoutReleaseAt(checkIn, checkInTime, holdHours) {
    const day = new Date(checkIn);
    day.setUTCHours(0, 0, 0, 0);
    const match = /^(\d{1,2}):(\d{2})/.exec((checkInTime ?? '').trim());
    const hours = match ? Number(match[1]) : NaN;
    const minutes = match ? Number(match[2]) : NaN;
    const valid = hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
    const checkInMinutes = valid ? hours * 60 + minutes : DEFAULT_CHECK_IN_MINUTES;
    return new Date(day.getTime() + (checkInMinutes - WAT_OFFSET_MINUTES) * 60_000 + holdHours * 3_600_000);
}
let HostPayoutsService = HostPayoutsService_1 = class HostPayoutsService {
    bookingModel;
    walletService;
    notificationsService;
    hostPlans;
    logger = new common_1.Logger(HostPayoutsService_1.name);
    holdHours;
    running = false;
    constructor(bookingModel, walletService, notificationsService, config, hostPlans) {
        this.bookingModel = bookingModel;
        this.walletService = walletService;
        this.notificationsService = notificationsService;
        this.hostPlans = hostPlans;
        const configured = Number(config.get('PAYOUT_HOLD_HOURS'));
        this.holdHours = Number.isFinite(configured) && configured >= 0 && config.get('PAYOUT_HOLD_HOURS') !== undefined
            ? configured
            : DEFAULT_HOLD_HOURS;
    }
    async hold(params) {
        const releaseAt = payoutReleaseAt(params.checkIn, params.checkInTime, await this.holdFor(params.hostId));
        const claimed = await this.bookingModel.findOneAndUpdate({ _id: params.bookingId, 'payout.status': { $exists: false } }, { $set: { payout: { status: booking_schema_1.PayoutStatus.HELD, amount: params.amount, releaseAt } } });
        if (!claimed) {
            this.logger.warn(`hold: booking ${params.bookingId} already has a payout — nothing added`);
            return null;
        }
        await this.walletService.holdFunds(params.hostId, params.amount);
        return releaseAt;
    }
    async addToHold(params) {
        const added = await this.bookingModel.findOneAndUpdate({ _id: params.bookingId, 'payout.status': { $in: [booking_schema_1.PayoutStatus.HELD, booking_schema_1.PayoutStatus.FROZEN] } }, { $inc: { 'payout.amount': params.amount } });
        if (added) {
            await this.walletService.holdFunds(params.hostId, params.amount);
            return;
        }
        if (await this.hold(params))
            return;
        await this.walletService.holdFunds(params.hostId, params.amount);
        await this.walletService.releaseHeldFunds(params.hostId, params.amount, 'Booking income: date change', `PAYOUT-${params.bookingId}-CHANGE`);
    }
    async holdFor(hostId) {
        if (!hostId || !this.hostPlans)
            return this.holdHours;
        return Math.min(this.holdHours, await this.hostPlans.payoutHoldHours(String(hostId)));
    }
    async reschedule(bookingId, checkIn, checkInTime) {
        const b = await this.bookingModel.findById(bookingId).select('hostId').lean();
        await this.bookingModel.updateOne({ _id: bookingId, 'payout.status': { $in: [booking_schema_1.PayoutStatus.HELD, booking_schema_1.PayoutStatus.FROZEN] } }, { $set: { 'payout.releaseAt': payoutReleaseAt(checkIn, checkInTime, await this.holdFor(b?.hostId)) } });
    }
    async freeze(bookingId) {
        const frozen = await this.bookingModel.findOneAndUpdate({ _id: bookingId, 'payout.status': booking_schema_1.PayoutStatus.HELD }, { $set: { 'payout.status': booking_schema_1.PayoutStatus.FROZEN } });
        return !!frozen;
    }
    async unfreeze(bookingId) {
        const back = await this.bookingModel.findOneAndUpdate({ _id: bookingId, 'payout.status': booking_schema_1.PayoutStatus.FROZEN }, { $set: { 'payout.status': booking_schema_1.PayoutStatus.HELD } }, { new: true });
        if (back?.payout && back.payout.releaseAt.getTime() <= Date.now()) {
            await this.release(bookingId);
        }
    }
    async reduceHold(bookingId, hostPortion, fullRefund) {
        const previous = await this.bookingModel.findOneAndUpdate({ _id: bookingId, 'payout.status': { $in: [booking_schema_1.PayoutStatus.HELD, booking_schema_1.PayoutStatus.FROZEN] } }, [
            {
                $set: {
                    'payout.amount': fullRefund ? 0 : { $max: [0, { $subtract: ['$payout.amount', hostPortion] }] },
                    'payout.status': {
                        $cond: [
                            fullRefund ? true : { $lte: [{ $subtract: ['$payout.amount', hostPortion] }, 0] },
                            booking_schema_1.PayoutStatus.REVERSED,
                            '$payout.status',
                        ],
                    },
                },
            },
        ]);
        if (!previous?.payout)
            return false;
        const removed = fullRefund ? previous.payout.amount : Math.min(previous.payout.amount, hostPortion);
        await this.walletService.dropHeldFunds(String(previous.hostId), removed);
        return true;
    }
    async settleNow(bookingId) {
        await this.release(bookingId);
    }
    async release(bookingId) {
        const claimed = await this.bookingModel
            .findOneAndUpdate({ _id: bookingId, 'payout.status': booking_schema_1.PayoutStatus.HELD, 'payout.amount': { $gt: 0 } }, { $set: { 'payout.status': booking_schema_1.PayoutStatus.RELEASED, 'payout.releasedAt': new Date() } }, { new: true })
            .populate('propertyId', 'title');
        if (!claimed?.payout)
            return false;
        const title = claimed.propertyId?.title ?? 'Property';
        const amount = claimed.payout.amount;
        try {
            await this.walletService.releaseHeldFunds(String(claimed.hostId), amount, `Booking income: ${title} - ${claimed.nights} night${claimed.nights !== 1 ? 's' : ''}`, `PAYOUT-${bookingId}`);
        }
        catch (err) {
            await this.bookingModel.updateOne({ _id: bookingId, 'payout.status': booking_schema_1.PayoutStatus.RELEASED }, { $set: { 'payout.status': booking_schema_1.PayoutStatus.HELD }, $unset: { 'payout.releasedAt': 1 } });
            throw err;
        }
        try {
            await this.notificationsService.create({
                userId: String(claimed.hostId),
                type: notification_schema_1.NotificationType.PAYOUT_RELEASED,
                title: 'Your earnings are ready',
                message: `${amount} ${claimed.currency ?? 'XAF'} from your booking at ${title} can now be withdrawn.`,
                link: '/host/withdraw',
                metadata: { bookingId, amount },
            }, {
                title: 'Vos revenus sont disponibles',
                message: `${amount} ${claimed.currency ?? 'XAF'} de votre réservation à ${title} peuvent maintenant être retirés.`,
            });
        }
        catch (err) {
            this.logger.warn(`release: notification failed for ${bookingId}: ${err?.message}`);
        }
        void this.notificationsService.emailHost?.('payout', String(bookingId), { amount });
        void this.walletService
            .autoWithdrawIfDue?.(String(claimed.hostId))
            ?.catch((e) => this.logger.warn(`Auto-withdrawal check failed for ${String(claimed.hostId)}: ${e?.message}`));
        return true;
    }
    async releaseDue(batchSize = 200) {
        const due = await this.bookingModel
            .find({
            'payout.status': booking_schema_1.PayoutStatus.HELD,
            'payout.releaseAt': { $lte: new Date() },
            status: { $nin: [booking_schema_1.BookingStatus.PENDING, booking_schema_1.BookingStatus.REJECTED] },
            'cancellation.refundStatus': { $nin: ['pending', 'failed'] },
        })
            .select('_id')
            .limit(batchSize)
            .lean();
        let released = 0;
        for (const booking of due) {
            try {
                if (await this.release(String(booking._id)))
                    released++;
            }
            catch (err) {
                this.logger.error(`releaseDue: booking ${booking._id}: ${err?.message}`);
            }
        }
        return released;
    }
    async runReleaseJob() {
        if (this.running)
            return;
        this.running = true;
        try {
            const released = await this.releaseDue();
            if (released)
                this.logger.log(`Released ${released} host payout(s)`);
        }
        catch (err) {
            this.logger.error(`release-host-payouts failed: ${err?.message}`, err?.stack);
        }
        finally {
            this.running = false;
        }
    }
    async listHeld(hostId) {
        const bookings = await this.bookingModel
            .find({
            hostId: new mongoose_2.Types.ObjectId(hostId),
            'payout.status': { $in: [booking_schema_1.PayoutStatus.HELD, booking_schema_1.PayoutStatus.FROZEN] },
        })
            .select('payout checkIn checkOut propertyId currency')
            .populate('propertyId', 'title')
            .sort({ 'payout.releaseAt': 1 })
            .limit(100)
            .lean();
        return bookings.map((b) => ({
            bookingId: String(b._id),
            propertyTitle: b.propertyId?.title ?? '',
            checkIn: b.checkIn,
            checkOut: b.checkOut,
            amount: b.payout.amount,
            currency: b.currency ?? 'XAF',
            status: b.payout.status,
            releaseAt: b.payout.releaseAt,
        }));
    }
};
exports.HostPayoutsService = HostPayoutsService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_10_MINUTES, { name: 'release-host-payouts' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HostPayoutsService.prototype, "runReleaseJob", null);
exports.HostPayoutsService = HostPayoutsService = HostPayoutsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(booking_schema_1.Booking.name)),
    __param(4, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, wallet_service_1.WalletService,
        notifications_service_1.NotificationsService,
        config_1.ConfigService,
        host_plans_service_1.HostPlansService])
], HostPayoutsService);
//# sourceMappingURL=host-payouts.service.js.map