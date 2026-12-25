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
var SplitPaymentsService_1;
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SplitPaymentsService = exports.RENT_PLATFORM_FEE_RATE = void 0;
exports.rentSplit = rentSplit;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const schedule_1 = require("@nestjs/schedule");
const split_payment_schema_1 = require("./schemas/split-payment.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const digital_lease_schema_1 = require("../digital-lease/schemas/digital-lease.schema");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
exports.RENT_PLATFORM_FEE_RATE = 0.1;
function rentSplit(amount) {
    const fee = Math.round(amount * exports.RENT_PLATFORM_FEE_RATE);
    return { fee, landlordShare: amount - fee };
}
let SplitPaymentsService = SplitPaymentsService_1 = class SplitPaymentsService {
    splitPaymentModel;
    userModel;
    notificationsService;
    leaseModel;
    logger = new common_1.Logger(SplitPaymentsService_1.name);
    constructor(splitPaymentModel, userModel, notificationsService, leaseModel) {
        this.splitPaymentModel = splitPaymentModel;
        this.userModel = userModel;
        this.notificationsService = notificationsService;
        this.leaseModel = leaseModel;
    }
    calculateSplit(dto) {
        const { totalRent, numberOfTenants, customPercentages } = dto;
        if (customPercentages) {
            if (customPercentages.length !== numberOfTenants) {
                throw new common_1.BadRequestException(`customPercentages must have exactly ${numberOfTenants} entries.`);
            }
            const sum = customPercentages.reduce((a, b) => a + b, 0);
            if (Math.abs(sum - 100) > 0.01) {
                throw new common_1.BadRequestException(`customPercentages must sum to 100 (got ${sum}).`);
            }
        }
        const shares = Array.from({ length: numberOfTenants }, (_, i) => {
            const percentage = customPercentages
                ? customPercentages[i]
                : 100 / numberOfTenants;
            const amount = Math.floor((totalRent * percentage) / 100);
            return { tenantIndex: i + 1, amount, percentage };
        });
        const distributed = shares.reduce((s, x) => s + x.amount, 0);
        const remainder = totalRent - distributed;
        if (remainder > 0)
            shares[0].amount += remainder;
        return { totalRent, numberOfTenants, shares, remainder };
    }
    async createCycleFor(userId, dto) {
        const lease = mongoose_2.Types.ObjectId.isValid(dto.leaseId) ? await this.leaseModel.findById(dto.leaseId).lean().exec() : null;
        if (!lease || String(lease.landlordUserId) !== userId)
            throw new common_1.NotFoundException('Lease not found');
        if (lease.status !== digital_lease_schema_1.LeaseStatus.ACTIVE)
            throw new common_1.BadRequestException('Everyone must sign the lease before rent can be asked.');
        const start = new Date(dto.cycleStart);
        if (start < new Date(lease.leaseStart) || start >= new Date(lease.leaseEnd)) {
            throw new common_1.BadRequestException('This month is outside the dates of the lease.');
        }
        const due = new Map(dto.tenantShares.map((s) => [s.tenantUserId, s.dueDate]));
        return this.createCycle(userId, {
            ...dto,
            propertyId: String(lease.propertyId),
            totalRent: lease.monthlyRent,
            tenantShares: lease.tenants.map((t) => ({
                tenantUserId: String(t.tenantUserId),
                tenantName: t.tenantName,
                tenantPhone: t.tenantPhone,
                amountDue: t.rentShare,
                dueDate: due.get(String(t.tenantUserId)) ?? dto.cycleStart,
            })),
        });
    }
    async createCycle(landlordUserId, dto) {
        const sharesSum = dto.tenantShares.reduce((s, t) => s + t.amountDue, 0);
        if (sharesSum !== dto.totalRent) {
            throw new common_1.BadRequestException(`Tenant shares sum to ${sharesSum} XAF but totalRent is ${dto.totalRent} XAF. They must match.`);
        }
        const existing = await this.splitPaymentModel
            .findOne({
            leaseId: new mongoose_2.Types.ObjectId(dto.leaseId),
            cycleStart: new Date(dto.cycleStart),
        })
            .exec();
        if (existing) {
            throw new common_1.BadRequestException(`A payment cycle already exists for this lease starting ${dto.cycleStart}.`);
        }
        const cycle = new this.splitPaymentModel({
            propertyId: new mongoose_2.Types.ObjectId(dto.propertyId),
            leaseId: new mongoose_2.Types.ObjectId(dto.leaseId),
            landlordUserId: new mongoose_2.Types.ObjectId(landlordUserId),
            cycleLabel: dto.cycleLabel,
            cycleStart: new Date(dto.cycleStart),
            cycleEnd: new Date(dto.cycleEnd),
            totalRent: dto.totalRent,
            totalCollected: 0,
            status: split_payment_schema_1.SplitPaymentStatus.PENDING,
            tenantShares: dto.tenantShares.map((t) => ({
                tenantUserId: new mongoose_2.Types.ObjectId(t.tenantUserId),
                tenantName: t.tenantName,
                tenantPhone: t.tenantPhone,
                amountDue: t.amountDue,
                amountPaid: 0,
                status: split_payment_schema_1.TenantShareStatus.UNPAID,
                momoPhone: t.momoPhone,
                momoProvider: t.momoProvider,
                dueDate: new Date(t.dueDate),
            })),
        });
        await cycle.save();
        this.notifyTenantsOfNewCycle(cycle).catch((err) => this.logger.warn(`Tenant cycle notification failed: ${err.message}`));
        this.logger.log(`✅ Split payment cycle created: ${cycle._id} (${dto.cycleLabel}) — ${dto.tenantShares.length} tenants`);
        return cycle;
    }
    async findById(cycleId) {
        if (!mongoose_2.Types.ObjectId.isValid(cycleId)) {
            throw new common_1.BadRequestException('Invalid cycle ID');
        }
        const cycle = await this.splitPaymentModel
            .findById(cycleId)
            .populate('propertyId', 'title address city')
            .exec();
        if (!cycle)
            throw new common_1.NotFoundException('Payment cycle not found');
        return cycle;
    }
    async findByIdFor(cycleId, userId, isAdmin) {
        const cycle = await this.findById(cycleId);
        const idOf = (v) => String(v?._id ?? v ?? '');
        const inIt = idOf(cycle.landlordUserId) === userId
            || (cycle.tenantShares ?? []).some((t) => idOf(t.tenantUserId) === userId);
        if (!inIt && !isAdmin)
            throw new common_1.NotFoundException('Payment cycle not found');
        return cycle;
    }
    async findByLease(leaseId, landlordUserId) {
        if (!mongoose_2.Types.ObjectId.isValid(leaseId))
            throw new common_1.BadRequestException('Invalid lease ID');
        const filter = { leaseId: new mongoose_2.Types.ObjectId(leaseId) };
        if (landlordUserId)
            filter.landlordUserId = new mongoose_2.Types.ObjectId(landlordUserId);
        return this.splitPaymentModel
            .find(filter)
            .populate('propertyId', 'title address city')
            .sort({ cycleStart: -1 })
            .exec();
    }
    async findMyPayments(tenantUserId) {
        return this.splitPaymentModel
            .find({ 'tenantShares.tenantUserId': new mongoose_2.Types.ObjectId(tenantUserId) })
            .populate('propertyId', 'title address city images')
            .sort({ cycleStart: -1 })
            .exec();
    }
    async findByLandlord(landlordUserId, status) {
        const filter = { landlordUserId: new mongoose_2.Types.ObjectId(landlordUserId) };
        if (status)
            filter.status = status;
        return this.splitPaymentModel
            .find(filter)
            .populate('propertyId', 'title address city')
            .sort({ cycleStart: -1 })
            .exec();
    }
    async recordPayment(cycleId, dto, requestingUserId) {
        const cycle = await this.splitPaymentModel.findById(cycleId).exec();
        if (!cycle)
            throw new common_1.NotFoundException('Payment cycle not found');
        const requestingUser = await this.userModel
            .findById(requestingUserId)
            .select('role')
            .exec();
        const isLandlord = cycle.landlordUserId.toString() === requestingUserId;
        const isAdmin = requestingUser?.role === user_schema_1.UserRole.ADMIN;
        if (!isLandlord && !isAdmin) {
            throw new common_1.ForbiddenException('You are not authorised to record this payment.');
        }
        const shareIndex = cycle.tenantShares.findIndex((s) => s.tenantUserId.toString() === dto.tenantUserId);
        if (shareIndex === -1) {
            throw new common_1.NotFoundException('Tenant share not found in this cycle.');
        }
        const share = cycle.tenantShares[shareIndex];
        if (share.status === split_payment_schema_1.TenantShareStatus.PAID) {
            throw new common_1.BadRequestException('This tenant has already paid for this cycle.');
        }
        const paid = Math.min(share.amountDue, (share.amountPaid ?? 0) + dto.amountPaid);
        cycle.tenantShares[shareIndex].amountPaid = paid;
        cycle.tenantShares[shareIndex].status =
            paid >= share.amountDue
                ? split_payment_schema_1.TenantShareStatus.PAID
                : split_payment_schema_1.TenantShareStatus.UNPAID;
        cycle.tenantShares[shareIndex].paidAt = new Date();
        if (dto.momoTransactionId) {
            cycle.tenantShares[shareIndex].momoTransactionId = dto.momoTransactionId;
        }
        if (dto.momoProvider) {
            cycle.tenantShares[shareIndex].momoProvider = dto.momoProvider;
        }
        cycle.totalCollected = cycle.tenantShares.reduce((s, t) => s + t.amountPaid, 0);
        cycle.status = this.deriveCycleStatus(cycle.tenantShares);
        cycle.markModified('tenantShares');
        await cycle.save();
        this.notifyIfComplete(cycle);
        this.logger.log(`✅ Payment recorded: tenant ${dto.tenantUserId} paid ${dto.amountPaid} XAF in cycle ${cycleId}`);
        return cycle;
    }
    async payableShare(cycleId, tenantUserId) {
        if (!mongoose_2.Types.ObjectId.isValid(cycleId))
            throw new common_1.BadRequestException('Invalid cycle ID');
        const cycle = await this.splitPaymentModel.findById(cycleId).populate('propertyId', 'title').exec();
        const share = cycle?.tenantShares?.find((s) => s.tenantUserId.toString() === tenantUserId);
        if (!cycle || !share)
            throw new common_1.NotFoundException('Payment cycle not found');
        if (cycle.status === split_payment_schema_1.SplitPaymentStatus.DISBURSED || share.status === split_payment_schema_1.TenantShareStatus.PAID || share.status === split_payment_schema_1.TenantShareStatus.WAIVED) {
            throw new common_1.ConflictException({ code: 'RENT_ALREADY_PAID', message: 'Votre part de ce loyer est déjà réglée.' });
        }
        const amount = Math.round(Math.max(0, (share.amountDue ?? 0) - (share.amountPaid ?? 0)));
        if (amount <= 0)
            throw new common_1.ConflictException({ code: 'RENT_ALREADY_PAID', message: 'Votre part de ce loyer est déjà réglée.' });
        const title = cycle.propertyId?.title ? String(cycle.propertyId.title) : 'Loyer';
        return { amount, label: `${title} · ${cycle.cycleLabel}`, leaseId: String(cycle.leaseId) };
    }
    async markSharePaidFromCheckout(cycleId, tenantUserId, info) {
        if (!mongoose_2.Types.ObjectId.isValid(cycleId))
            return 'not_possible';
        const cycle = await this.splitPaymentModel.findById(cycleId).exec();
        if (!cycle)
            return 'not_possible';
        const i = cycle.tenantShares.findIndex((s) => s.tenantUserId.toString() === tenantUserId);
        if (i === -1)
            return 'not_possible';
        const share = cycle.tenantShares[i];
        if (share.checkoutPaymentId === info.checkoutPaymentId)
            return 'already_done';
        if (share.status === split_payment_schema_1.TenantShareStatus.PAID || share.status === split_payment_schema_1.TenantShareStatus.WAIVED || cycle.status === split_payment_schema_1.SplitPaymentStatus.DISBURSED) {
            return 'not_possible';
        }
        const paid = (share.amountPaid ?? 0) + info.amount;
        if (paid > share.amountDue + 1)
            return 'not_possible';
        share.amountPaid = paid;
        share.status = paid >= share.amountDue - 1 ? split_payment_schema_1.TenantShareStatus.PAID : share.status;
        share.paidAt = info.paidAt ?? new Date();
        share.checkoutPaymentId = info.checkoutPaymentId;
        share.paymentMethod = info.method;
        if (info.providerReference)
            share.momoTransactionId = info.providerReference;
        cycle.totalCollected = cycle.tenantShares.reduce((s, t) => s + (t.amountPaid ?? 0), 0);
        cycle.status = this.deriveCycleStatus(cycle.tenantShares);
        cycle.markModified('tenantShares');
        await cycle.save();
        const cid = cycle._id.toString();
        const got = rentSplit(info.amount).landlordShare;
        this.notificationsService.create({
            userId: cycle.landlordUserId.toString(),
            type: notification_schema_1.NotificationType.PAYMENT_RECEIVED,
            title: `${share.tenantName} paid their rent`,
            message: `${info.amount.toLocaleString()} XAF paid for ${cycle.cycleLabel}. ${got.toLocaleString()} XAF go to your wallet, after the 10% fee.`,
            fr: { title: `${share.tenantName} a payé son loyer`, message: `${info.amount.toLocaleString('fr-FR')} XAF payés pour ${cycle.cycleLabel}. ${got.toLocaleString('fr-FR')} XAF vont dans votre portefeuille, après les frais de 10 %.` },
            metadata: { cycleId: cid, amount: info.amount, currency: 'XAF' },
        }).catch((err) => this.logger.warn(`Notification failed: ${err.message}`));
        this.notifyIfComplete(cycle);
        this.logger.log(`✅ Rent paid through checkout: tenant ${tenantUserId}, ${info.amount} XAF, cycle ${cid}`);
        return 'activated';
    }
    notifyIfComplete(cycle) {
        if (cycle.status !== split_payment_schema_1.SplitPaymentStatus.COMPLETE)
            return;
        this.notificationsService.create({
            userId: cycle.landlordUserId.toString(),
            type: notification_schema_1.NotificationType.PAYMENT_RECEIVED,
            title: 'All tenants have paid!',
            message: `Full rent of ${cycle.totalRent.toLocaleString()} XAF collected for ${cycle.cycleLabel}.`,
            fr: { title: 'Tous les locataires ont payé !', message: `Loyer complet de ${cycle.totalRent.toLocaleString('fr-FR')} XAF encaissé pour ${cycle.cycleLabel}.` },
            metadata: {
                cycleId: cycle._id.toString(),
                amount: cycle.totalRent,
                currency: 'XAF',
            },
        }).catch((err) => this.logger.warn(`Notification failed: ${err.message}`));
    }
    async assertCanRequest(cycleId, tenantUserId, requesterId, isAdmin) {
        const cycle = mongoose_2.Types.ObjectId.isValid(cycleId) ? await this.splitPaymentModel.findById(cycleId).exec() : null;
        if (!cycle || (!isAdmin && cycle.landlordUserId.toString() !== requesterId))
            throw new common_1.NotFoundException('Payment cycle not found');
        if (!cycle.tenantShares.some((s) => s.tenantUserId.toString() === tenantUserId))
            throw new common_1.NotFoundException('Tenant share not found in this cycle.');
    }
    async tellTenantRequested(cycleId, tenantUserId, amount) {
        try {
            const cycle = await this.splitPaymentModel.findById(cycleId).exec();
            if (!cycle)
                return;
            await this.notificationsService.create({
                userId: tenantUserId,
                type: notification_schema_1.NotificationType.SYSTEM,
                title: 'Your landlord asks for the rent',
                message: `Approve ${amount.toLocaleString()} XAF on your phone for ${cycle.cycleLabel}.`,
                fr: { title: 'Votre propriétaire demande le loyer', message: `Validez ${amount.toLocaleString('fr-FR')} XAF sur votre téléphone pour ${cycle.cycleLabel}.` },
                metadata: { cycleId, leaseId: String(cycle.leaseId), amount, currency: 'XAF' },
            });
        }
        catch (err) {
            this.logger.warn(`Notification failed: ${err?.message}`);
        }
    }
    async landlordOf(cycleId) {
        const cycle = await this.splitPaymentModel.findById(cycleId).exec();
        return cycle ? cycle.landlordUserId.toString() : null;
    }
    async markOverdueShares() {
        const now = new Date();
        const staleCycles = await this.splitPaymentModel
            .find({
            status: { $in: [split_payment_schema_1.SplitPaymentStatus.PENDING, split_payment_schema_1.SplitPaymentStatus.PARTIAL] },
            'tenantShares.dueDate': { $lt: now },
            'tenantShares.status': split_payment_schema_1.TenantShareStatus.UNPAID,
        })
            .exec();
        let overdueCount = 0;
        for (const cycle of staleCycles) {
            let modified = false;
            for (const share of cycle.tenantShares) {
                if (share.status === split_payment_schema_1.TenantShareStatus.UNPAID &&
                    share.dueDate < now) {
                    share.status = split_payment_schema_1.TenantShareStatus.OVERDUE;
                    modified = true;
                    overdueCount++;
                    this.notificationsService.create({
                        userId: share.tenantUserId.toString(),
                        type: notification_schema_1.NotificationType.SYSTEM,
                        title: 'Rent payment overdue',
                        message: `Your rent share of ${share.amountDue.toLocaleString()} XAF for ${cycle.cycleLabel} is now overdue.`,
                        fr: { title: 'Loyer en retard', message: `Votre part de loyer de ${share.amountDue.toLocaleString('fr-FR')} XAF pour ${cycle.cycleLabel} est maintenant en retard.` },
                        metadata: {
                            cycleId: cycle._id.toString(),
                            amount: share.amountDue,
                            currency: 'XAF',
                        },
                    }).catch(() => { });
                }
            }
            if (modified) {
                cycle.status = this.deriveCycleStatus(cycle.tenantShares);
                cycle.markModified('tenantShares');
                await cycle.save();
            }
        }
        if (overdueCount > 0) {
            this.logger.log(`⏰ Marked ${overdueCount} tenant shares as OVERDUE`);
        }
    }
    deriveCycleStatus(shares) {
        const statuses = shares.map((s) => s.status);
        if (statuses.every((s) => s === split_payment_schema_1.TenantShareStatus.PAID)) {
            return split_payment_schema_1.SplitPaymentStatus.COMPLETE;
        }
        if (statuses.some((s) => s === split_payment_schema_1.TenantShareStatus.OVERDUE)) {
            return split_payment_schema_1.SplitPaymentStatus.OVERDUE;
        }
        if (statuses.some((s) => s === split_payment_schema_1.TenantShareStatus.PAID)) {
            return split_payment_schema_1.SplitPaymentStatus.PARTIAL;
        }
        return split_payment_schema_1.SplitPaymentStatus.PENDING;
    }
    async notifyTenantsOfNewCycle(cycle) {
        await Promise.all(cycle.tenantShares.map((share) => this.notificationsService.create({
            userId: share.tenantUserId.toString(),
            type: notification_schema_1.NotificationType.SYSTEM,
            title: `Rent due — ${cycle.cycleLabel}`,
            message: `Your share of ${share.amountDue.toLocaleString()} XAF is due by ${share.dueDate.toLocaleDateString()}.`,
            fr: { title: `Loyer à payer — ${cycle.cycleLabel}`, message: `Votre part de ${share.amountDue.toLocaleString('fr-FR')} XAF est à payer avant le ${share.dueDate.toLocaleDateString('fr-FR')}.` },
            metadata: {
                cycleId: cycle._id.toString(),
                amount: share.amountDue,
                currency: 'XAF',
            },
        })));
    }
};
exports.SplitPaymentsService = SplitPaymentsService;
__decorate([
    (0, schedule_1.Cron)('0 8 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SplitPaymentsService.prototype, "markOverdueShares", null);
exports.SplitPaymentsService = SplitPaymentsService = SplitPaymentsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(split_payment_schema_1.SplitPayment.name)),
    __param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(3, (0, mongoose_1.InjectModel)(digital_lease_schema_1.DigitalLease.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, notifications_service_1.NotificationsService, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object])
], SplitPaymentsService);
//# sourceMappingURL=split-payments.service.js.map