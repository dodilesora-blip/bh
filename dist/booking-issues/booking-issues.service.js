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
var BookingIssuesService_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BookingIssuesService = exports.REPORT_WINDOW_AFTER_CHECKOUT_MS = void 0;
exports.reportWindow = reportWindow;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const host_payouts_service_1 = require("../payments/services/host-payouts.service");
const co_hosts_service_1 = require("../co-hosts/co-hosts.service");
const payments_service_1 = require("../payments/services/payments.service");
const user_schema_1 = require("../users/schemas/user.schema");
const booking_issue_schema_1 = require("./schemas/booking-issue.schema");
exports.REPORT_WINDOW_AFTER_CHECKOUT_MS = 72 * 3_600_000;
const PHOTO_FOLDER_PATH = '/horohouse/booking-issues/';
function reportWindow(booking, now = Date.now()) {
    const stayed = booking.status === booking_schema_1.BookingStatus.CONFIRMED || booking.status === booking_schema_1.BookingStatus.COMPLETED;
    if (!stayed || booking.paymentStatus !== booking_schema_1.PaymentStatus.PAID)
        return null;
    const opensAt = new Date(booking.checkIn);
    opensAt.setUTCHours(0, 0, 0, 0);
    const closesAt = new Date(new Date(booking.checkOut).getTime() + exports.REPORT_WINDOW_AFTER_CHECKOUT_MS);
    return { opensAt, closesAt, isOpen: now >= opensAt.getTime() && now <= closesAt.getTime() };
}
const idOf = (user) => String(user._id ?? user.id);
let BookingIssuesService = BookingIssuesService_1 = class BookingIssuesService {
    issueModel;
    bookingModel;
    payments;
    payouts;
    notifications;
    coHosts;
    logger = new common_1.Logger(BookingIssuesService_1.name);
    constructor(issueModel, bookingModel, payments, payouts, notifications, coHosts) {
        this.issueModel = issueModel;
        this.bookingModel = bookingModel;
        this.payments = payments;
        this.payouts = payouts;
        this.notifications = notifications;
        this.coHosts = coHosts;
    }
    async report(user, dto) {
        const booking = await this.findBooking(dto.bookingId);
        if (String(booking.guestId) !== idOf(user)) {
            throw new common_1.ForbiddenException('Only the guest on this booking can report a problem');
        }
        const window = reportWindow(booking);
        if (!window)
            throw new common_1.BadRequestException('You can only report a problem with a paid, confirmed stay');
        if (!window.isOpen) {
            throw new common_1.BadRequestException(Date.now() < window.opensAt.getTime()
                ? 'You can report a problem from your check-in day. Before that, you can message your host or cancel.'
                : 'The time to report a problem with this stay has passed. Contact support for help.');
        }
        const photos = dto.photos ?? [];
        if (photos.some((url) => !this.isOurPhoto(url)))
            throw new common_1.BadRequestException('One of the photos is not valid');
        let issue;
        try {
            issue = await this.issueModel.create({
                bookingId: booking._id,
                guestId: booking.guestId,
                hostId: booking.hostId,
                propertyId: booking.propertyId,
                category: dto.category,
                description: dto.description,
                photos,
            });
        }
        catch (err) {
            if (err?.code === 11000)
                throw new common_1.ConflictException('You already reported a problem with this stay');
            throw err;
        }
        issue.payoutFrozen = await this.payouts.freeze(String(booking._id));
        await issue.save();
        const bookingId = String(booking._id);
        await this.notify(String(booking.hostId), {
            title: 'A guest reported a problem',
            message: issue.payoutFrozen
                ? 'A guest reported a problem with their stay. Your payout for it is on hold until we review it. Add your side now.'
                : 'A guest reported a problem with their stay. Add your side now.',
            fr: { title: 'Un voyageur a signalé un problème', message: issue.payoutFrozen ? "Un voyageur a signalé un problème avec son séjour. Votre versement est bloqué le temps que nous l'examinions. Donnez votre version maintenant." : 'Un voyageur a signalé un problème avec son séjour. Donnez votre version maintenant.' },
            link: `/host/booking/${bookingId}`,
            metadata: { bookingId, propertyId: String(booking.propertyId) },
        });
        await this.coHosts.notifyCoHosts(booking.propertyId, {
            type: notification_schema_1.NotificationType.BOOKING_ISSUE,
            title: 'A guest reported a problem',
            message: 'A guest reported a problem with their stay. Add your side now.',
            fr: { title: 'Un voyageur a signalé un problème', message: 'Un voyageur a signalé un problème avec son séjour. Donnez votre version maintenant.' },
            link: `/host/booking/${bookingId}`,
            metadata: { bookingId, propertyId: String(booking.propertyId) },
        });
        void this.notifications.emailHost?.('issue', bookingId, { category: dto.category, description: dto.description, payoutFrozen: issue.payoutFrozen });
        await this.notifications.notifyAdmins({
            title: 'Stay problem to review',
            message: `Booking ${bookingId}: ${dto.category}. ${issue.payoutFrozen ? 'The host payout is frozen.' : 'The host was already paid.'}`,
            link: '/admin/issues',
            metadata: { bookingId, issueId: String(issue._id) },
        });
        return issue;
    }
    isOurPhoto(url) {
        const cloud = process.env.CLOUDINARY_CLOUD_NAME;
        return !!cloud
            && url.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`)
            && url.includes(PHOTO_FOLDER_PATH);
    }
    async forBooking(user, bookingId) {
        const booking = await this.findBooking(bookingId);
        const isGuest = String(booking.guestId) === idOf(user);
        const isHost = String(booking.hostId) === idOf(user);
        if (!isGuest && !isHost && user.role !== user_schema_1.UserRole.ADMIN && !(await this.coHosts.isActive(idOf(user), booking.propertyId))) {
            throw new common_1.ForbiddenException('This is not your booking');
        }
        const issue = await this.issueModel.findOne({ bookingId: booking._id }).sort({ createdAt: -1 }).lean();
        const window = reportWindow(booking);
        return {
            issue,
            canReport: isGuest && !!window?.isOpen && !(issue && issue.active),
            reportOpensAt: window?.opensAt ?? null,
            reportClosesAt: window?.closesAt ?? null,
        };
    }
    async respond(user, issueId, message) {
        const issue = await this.findIssue(issueId);
        if (String(issue.hostId) !== idOf(user) && !(await this.coHosts.isActive(idOf(user), issue.propertyId))) {
            throw new common_1.ForbiddenException('This is not your booking');
        }
        if (issue.status !== booking_issue_schema_1.IssueStatus.OPEN)
            throw new common_1.BadRequestException('This report has already been decided');
        issue.hostResponse = message;
        issue.hostRespondedAt = new Date();
        await issue.save();
        await this.notifications.notifyAdmins({
            title: 'Host replied to a stay problem',
            message: `Booking ${issue.bookingId}: the host added their side.`,
            link: '/admin/issues',
            metadata: { bookingId: String(issue.bookingId), issueId },
        });
        return issue;
    }
    async adminList(state = 'open', limit = 50) {
        const statuses = state === 'open' ? [booking_issue_schema_1.IssueStatus.OPEN, booking_issue_schema_1.IssueStatus.RESOLVING] : [booking_issue_schema_1.IssueStatus.RESOLVED];
        const [items, openCount] = await Promise.all([
            this.issueModel
                .find({ status: { $in: statuses } })
                .sort({ createdAt: state === 'open' ? 1 : -1 })
                .limit(Math.min(limit, 100))
                .populate('guestId', 'name email phoneNumber')
                .populate('hostId', 'name email phoneNumber')
                .populate('propertyId', 'title')
                .populate('bookingId', 'checkIn checkOut status paymentStatus priceBreakdown.totalAmount currency payout issueRefundAmount')
                .lean(),
            this.issueModel.countDocuments({ status: { $in: [booking_issue_schema_1.IssueStatus.OPEN, booking_issue_schema_1.IssueStatus.RESOLVING] } }),
        ]);
        return { items, openCount };
    }
    async resolve(admin, issueId, dto) {
        const current = await this.findIssue(issueId);
        const booking = await this.findBooking(String(current.bookingId));
        let refundAmount = 0;
        if (dto.outcome === booking_issue_schema_1.IssueOutcome.REFUND) {
            const left = booking.paymentStatus === booking_schema_1.PaymentStatus.PAID ? await this.payments.refundableAmount(booking._id) : 0;
            if (!(left > 0)) {
                throw new common_1.BadRequestException('This booking has already been refunded. Close the report with no refund.');
            }
            refundAmount = dto.amount ?? left;
            if (refundAmount <= 0 || refundAmount > left) {
                throw new common_1.BadRequestException(`The refund must be between 1 and ${left} ${booking.currency ?? 'XAF'}`);
            }
        }
        const claimed = await this.issueModel.findOneAndUpdate({
            _id: issueId,
            status: dto.outcome === booking_issue_schema_1.IssueOutcome.NO_REFUND
                ? { $in: [booking_issue_schema_1.IssueStatus.OPEN, booking_issue_schema_1.IssueStatus.RESOLVING] }
                : booking_issue_schema_1.IssueStatus.OPEN,
        }, { $set: { status: booking_issue_schema_1.IssueStatus.RESOLVING, resolvedBy: new mongoose_2.Types.ObjectId(idOf(admin)) } }, { new: true });
        if (!claimed)
            throw new common_1.ConflictException('This report has already been decided, or is being decided');
        if (refundAmount > 0) {
            await this.sendRefund(claimed, booking, refundAmount, dto.note);
        }
        try {
            if (claimed.payoutFrozen)
                await this.payouts.unfreeze(String(booking._id));
        }
        catch (err) {
            this.logger.error(`resolve: payout for booking ${booking._id} not released yet: ${err?.message}`);
        }
        claimed.status = booking_issue_schema_1.IssueStatus.RESOLVED;
        claimed.active = false;
        claimed.outcome = dto.outcome;
        claimed.refundAmount = refundAmount || undefined;
        claimed.resolutionNote = dto.note;
        claimed.resolvedAt = new Date();
        await claimed.save();
        const bookingId = String(booking._id);
        const summary = refundAmount > 0
            ? `${refundAmount} ${booking.currency ?? 'XAF'} was refunded to the guest.`
            : 'No refund was given.';
        await this.notify(String(booking.guestId), {
            title: 'We reviewed your report',
            message: `${summary} ${dto.note}`,
            fr: { title: 'Nous avons examiné votre signalement', message: `${refundAmount > 0 ? `${refundAmount} ${booking.currency ?? 'XAF'} ont été remboursés au voyageur.` : "Aucun remboursement n'a été accordé."} ${dto.note}` },
            link: `/booking/${bookingId}`,
            metadata: { bookingId, propertyId: String(booking.propertyId) },
        });
        await this.notify(String(booking.hostId), {
            title: 'We reviewed the reported problem',
            message: `${summary} ${dto.note}`,
            fr: { title: 'Nous avons examiné le problème signalé', message: `${refundAmount > 0 ? `${refundAmount} ${booking.currency ?? 'XAF'} ont été remboursés au voyageur.` : "Aucun remboursement n'a été accordé."} ${dto.note}` },
            link: `/host/booking/${bookingId}`,
            metadata: { bookingId, propertyId: String(booking.propertyId) },
        });
        return claimed;
    }
    async sendRefund(issue, booking, amount, note) {
        const backToOpen = () => this.issueModel.updateOne({ _id: issue._id, status: booking_issue_schema_1.IssueStatus.RESOLVING }, { $set: { status: booking_issue_schema_1.IssueStatus.OPEN }, $unset: { resolvedBy: 1 } });
        let refunded = false;
        try {
            refunded = await this.payments.processBookingRefund(String(booking._id), amount, note, 'stay_issue');
        }
        catch (err) {
            await backToOpen();
            throw new common_1.BadGatewayException(`CamerPay refused the refund: ${err?.message ?? err}`);
        }
        if (!refunded) {
            await backToOpen();
            throw new common_1.BadGatewayException('The refund did not go through. No money was sent.');
        }
        const left = await this.payments.refundableAmount(booking._id);
        if (left === 0 && booking.status === booking_schema_1.BookingStatus.CONFIRMED) {
            await this.bookingModel.updateOne({ _id: booking._id, status: booking_schema_1.BookingStatus.CONFIRMED }, {
                $set: {
                    status: booking_schema_1.BookingStatus.CANCELLED,
                    cancellation: {
                        cancelledBy: booking_schema_1.CancelledBy.ADMIN,
                        cancelledAt: new Date(),
                        reason: note,
                        refundAmount: amount,
                        refundStatus: 'processed',
                    },
                },
            });
        }
    }
    async findBooking(bookingId) {
        if (!(0, mongoose_2.isValidObjectId)(bookingId))
            throw new common_1.NotFoundException('Booking not found');
        const booking = await this.bookingModel.findById(bookingId);
        if (!booking)
            throw new common_1.NotFoundException('Booking not found');
        return booking;
    }
    async findIssue(issueId) {
        if (!(0, mongoose_2.isValidObjectId)(issueId))
            throw new common_1.NotFoundException('Report not found');
        const issue = await this.issueModel.findById(issueId);
        if (!issue)
            throw new common_1.NotFoundException('Report not found');
        return issue;
    }
    async notify(userId, params) {
        try {
            await this.notifications.create({ userId, type: notification_schema_1.NotificationType.BOOKING_ISSUE, ...params });
        }
        catch (err) {
            this.logger.warn(`Notification to ${userId} failed: ${err?.message}`);
        }
    }
};
exports.BookingIssuesService = BookingIssuesService;
exports.BookingIssuesService = BookingIssuesService = BookingIssuesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(booking_issue_schema_1.BookingIssue.name)),
    __param(1, (0, mongoose_1.InjectModel)(booking_schema_1.Booking.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, payments_service_1.PaymentsService,
        host_payouts_service_1.HostPayoutsService,
        notifications_service_1.NotificationsService,
        co_hosts_service_1.CoHostsService])
], BookingIssuesService);
//# sourceMappingURL=booking-issues.service.js.map