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
var PurchaseGateway_1;
var _a, _b, _c, _d, _e, _f;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PurchaseGateway = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const transaction_schema_1 = require("../payments/schemas/transaction.schema");
const listing_boost_schema_1 = require("../payments/schemas/listing-boost.schema");
const wallet_schema_1 = require("../payments/schemas/wallet.schema");
const subscription_schema_1 = require("../payments/schemas/subscription.schema");
const subscriptions_service_1 = require("../payments/services/subscriptions.service");
const host_plans_service_1 = require("../host-plans/host-plans.service");
const host_plan_tiers_1 = require("../host-plans/host-plan-tiers");
const listing_boost_service_1 = require("../payments/services/listing-boost.service");
const wallet_service_1 = require("../payments/services/wallet.service");
const property_schema_1 = require("../properties/schemas/property.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const booking_changes_service_1 = require("../booking-changes/booking-changes.service");
const essentials_service_1 = require("../essentials/essentials.service");
const split_payments_service_1 = require("../split-payments/split-payments.service");
const momo_util_1 = require("./momo.util");
const hall_bookings_service_1 = require("../hall-bookings/hall-bookings.service");
const SOLD_BOOSTS = [listing_boost_schema_1.BoostType.STANDARD, listing_boost_schema_1.BoostType.FEATURED, listing_boost_schema_1.BoostType.HOMEPAGE, listing_boost_schema_1.BoostType.SOCIAL_MEDIA];
const DURATIONS = [24, 168, 720];
let PurchaseGateway = PurchaseGateway_1 = class PurchaseGateway {
    transactions;
    boosts;
    properties;
    users;
    wallets;
    subscriptionDocs;
    subscriptions;
    listingBoosts;
    walletService;
    dateChanges;
    essentials;
    rent;
    halls;
    hostPlans;
    logger = new common_1.Logger(PurchaseGateway_1.name);
    constructor(transactions, boosts, properties, users, wallets, subscriptionDocs, subscriptions, listingBoosts, walletService, dateChanges, essentials, rent, halls, hostPlans) {
        this.transactions = transactions;
        this.boosts = boosts;
        this.properties = properties;
        this.users = users;
        this.wallets = wallets;
        this.subscriptionDocs = subscriptionDocs;
        this.subscriptions = subscriptions;
        this.listingBoosts = listingBoosts;
        this.walletService = walletService;
        this.dateChanges = dateChanges;
        this.essentials = essentials;
        this.rent = rent;
        this.halls = halls;
        this.hostPlans = hostPlans;
    }
    async quote(userId, req) {
        const user = await this.users.findById(userId).select('name phoneNumber').lean();
        if (!user)
            throw new common_1.NotFoundException('Compte introuvable.');
        const local = (0, momo_util_1.normalizeCmPhone)(user.phoneNumber);
        const base = { customerName: user.name, customerPhone: local ?? undefined };
        if (req.purpose === 'hall') {
            if (!req.hallBookingId || !(0, mongoose_2.isValidObjectId)(req.hallBookingId) || !req.hallPart)
                throw new common_1.BadRequestException('Réservation invalide.');
            const h = await this.halls.payable(req.hallBookingId, req.hallPart, userId);
            return {
                ...base,
                amount: h.amount,
                key: `hall:${req.hallBookingId}:${req.hallPart}`,
                purchase: { label: h.label, hallBookingId: req.hallBookingId, hallPart: req.hallPart, propertyTitle: h.propertyTitle },
            };
        }
        if (req.purpose === 'rent') {
            if (!req.cycleId || !(0, mongoose_2.isValidObjectId)(req.cycleId))
                throw new common_1.BadRequestException('Loyer invalide.');
            const r = await this.rent.payableShare(req.cycleId, userId);
            return {
                ...base,
                amount: r.amount,
                key: `rent:${req.cycleId}:${userId}`,
                purchase: { label: r.label, cycleId: req.cycleId, leaseId: r.leaseId },
            };
        }
        if (req.purpose === 'essentials') {
            if (!req.orderId || !(0, mongoose_2.isValidObjectId)(req.orderId))
                throw new common_1.BadRequestException('Commande invalide.');
            const o = await this.essentials.payable(userId, req.orderId);
            return {
                ...base,
                amount: o.amount,
                key: `ess:${req.orderId}`,
                purchase: { label: o.label, orderId: req.orderId, orderNumber: o.number },
            };
        }
        if (req.purpose === 'date_change') {
            if (!req.changeId || !(0, mongoose_2.isValidObjectId)(req.changeId))
                throw new common_1.BadRequestException('Demande invalide.');
            const { change, title } = await this.dateChanges.payable(userId, req.changeId);
            return {
                ...base,
                amount: change.amountDue,
                key: `change:${req.changeId}`,
                purchase: {
                    label: title,
                    propertyTitle: title,
                    changeId: req.changeId,
                    bookingId: String(change.bookingId),
                    checkIn: change.checkIn,
                    checkOut: change.checkOut,
                },
            };
        }
        if (req.purpose === 'subscription') {
            const plans = await this.subscriptions.getPlans();
            const plan = plans.find((p) => p.name === req.planName);
            if (!plan)
                throw new common_1.NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'Cette formule n’existe plus.' });
            const cycle = req.billingCycle ?? 'monthly';
            if ((0, host_plan_tiers_1.isHostPlanName)(plan.name)) {
                const change = await this.hostPlans.planChange(userId, plan.name, cycle);
                return {
                    ...base,
                    amount: change.amount,
                    key: `sub:${userId}`,
                    purchase: {
                        label: `${plan.displayName} (${cycle})`,
                        planName: plan.name,
                        billingCycle: cycle,
                        change: change.kind,
                        credit: change.credit,
                        price: change.price,
                        startsAt: change.startsAt,
                    },
                };
            }
            const amount = Number(plan.pricing?.[cycle] ?? 0);
            if (!(amount > 0)) {
                throw new common_1.UnprocessableEntityException({ code: 'PLAN_NOT_PAYABLE', message: 'Cette formule n’est pas payante pour cette période.' });
            }
            const current = await this.subscriptions.getUserSubscription(userId);
            if (current && current.plan === plan.name && current.billingCycle === cycle) {
                throw new common_1.ConflictException({ code: 'ALREADY_ON_PLAN', message: 'Vous avez déjà cette formule.' });
            }
            return {
                ...base,
                amount,
                key: `sub:${userId}`,
                purchase: {
                    label: `${plan.displayName} (${cycle})`,
                    planName: plan.name,
                    billingCycle: cycle,
                },
            };
        }
        if (!req.propertyId || !(0, mongoose_2.isValidObjectId)(req.propertyId))
            throw new common_1.BadRequestException('Annonce invalide.');
        if (!req.boostType || !SOLD_BOOSTS.includes(req.boostType)) {
            throw new common_1.BadRequestException({ code: 'INVALID_BOOST', message: 'Ce type de boost n’existe pas.' });
        }
        if (!req.duration || !DURATIONS.includes(Number(req.duration))) {
            throw new common_1.BadRequestException({ code: 'INVALID_DURATION', message: 'Durée de boost invalide.' });
        }
        const property = await this.properties.findById(req.propertyId).select('title ownerId agentId isActive').lean();
        if (!property)
            throw new common_1.NotFoundException('Annonce introuvable.');
        if (String(property.ownerId) !== String(userId) && String(property.agentId ?? '') !== String(userId)) {
            throw new common_1.ForbiddenException({ code: 'NOT_YOUR_LISTING', message: 'Vous ne pouvez booster que vos propres annonces.' });
        }
        if (property.isActive === false) {
            throw new common_1.UnprocessableEntityException({ code: 'LISTING_HIDDEN', message: 'Remettez l’annonce en ligne avant de la booster.' });
        }
        const active = await this.activeBoostFor(req.propertyId);
        if (active) {
            throw new common_1.ConflictException({
                code: 'ALREADY_BOOSTED',
                message: 'Cette annonce est déjà boostée.',
                endsAt: active.endDate,
            });
        }
        const amount = this.listingBoosts.getBoostPricing(req.boostType, Number(req.duration));
        return {
            ...base,
            amount,
            key: `boost:${req.propertyId}`,
            purchase: {
                label: `Boost ${req.boostType} · ${Number(req.duration) / 24} j · ${property.title ?? ''}`.trim(),
                propertyId: String(req.propertyId),
                propertyTitle: property.title,
                boostType: req.boostType,
                duration: Number(req.duration),
            },
        };
    }
    async quoteView(userId, req) {
        const q = await this.quote(userId, req);
        const wallet = await this.wallets.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).select('balance').lean();
        const walletBalance = Math.max(0, Math.floor(wallet?.balance ?? 0));
        let planBoostsLeft = 0;
        if (req.purpose === 'boost') {
            const sub = await this.subscriptions.getUserSubscription(userId);
            if (sub) {
                const limit = this.boostLimitOf(sub);
                planBoostsLeft = limit === -1 ? -1 : Math.max(0, limit - (sub.boostsUsed ?? 0));
            }
            if (planBoostsLeft === 0 && (await this.hostPlans.welcomeBoostLeft(userId)))
                planBoostsLeft = 1;
        }
        return {
            purpose: req.purpose,
            amount: q.amount,
            currency: 'XAF',
            label: q.purchase.label ?? '',
            purchase: q.purchase,
            walletBalance,
            canUseWallet: req.purpose !== 'date_change' && req.purpose !== 'essentials' && req.purpose !== 'rent' && req.purpose !== 'hall' && walletBalance >= q.amount && q.amount > 0,
            planBoostsLeft,
            canUsePlanCredit: req.purpose === 'boost' && planBoostsLeft !== 0,
        };
    }
    async chargeWallet(userId, amount, label, reference) {
        try {
            await this.walletService.debitWallet(userId, amount, `Paiement : ${label}`, reference);
        }
        catch (err) {
            if (err?.status === 404 || /insufficient/i.test(String(err?.message))) {
                throw new common_1.UnprocessableEntityException({ code: 'WALLET_TOO_LOW', message: 'Solde du portefeuille insuffisant.' });
            }
            throw err;
        }
    }
    async refundWallet(userId, amount, label, reference) {
        await this.walletService.creditWallet(userId, amount, `Remboursement : ${label}`, reference);
        await this.wallets.updateOne({ userId: new mongoose_2.Types.ObjectId(userId) }, { $inc: { totalEarned: -amount } });
    }
    boostLimitOf(sub) {
        return (0, host_plan_tiers_1.isHostPlanName)(sub?.plan) ? (0, host_plan_tiers_1.tierOf)(sub.plan).boostsPerMonth : sub?.features?.boostsPerMonth ?? 0;
    }
    async usePlanBoost(userId) {
        const sub = await this.subscriptions.getUserSubscription(userId);
        const limit = sub ? this.boostLimitOf(sub) : 0;
        if (!sub || limit === 0)
            return this.hostPlans.takeWelcomeBoost(userId);
        const filter = { _id: sub._id, status: sub.status };
        if (limit !== -1)
            filter.boostsUsed = { $lt: limit };
        const res = await this.subscriptionDocs.updateOne(filter, { $inc: { boostsUsed: 1 } });
        return res.modifiedCount === 1;
    }
    async releasePlanBoost(userId) {
        const sub = await this.subscriptions.getUserSubscription(userId);
        if (!sub || this.boostLimitOf(sub) === 0)
            return this.hostPlans.giveBackWelcomeBoost(userId);
        await this.subscriptionDocs.updateOne({ _id: sub._id, boostsUsed: { $gt: 0 } }, { $inc: { boostsUsed: -1 } });
    }
    async activate(payment, save) {
        const purchase = { ...(payment.purchase ?? {}) };
        const userId = String(payment.userId);
        if (payment.purpose === 'hall') {
            const result = await this.halls.markPaid(String(purchase.hallBookingId), purchase.hallPart, {
                amount: payment.amount,
                checkoutPaymentId: String(payment._id),
                method: payment.operator ?? payment.method,
                providerReference: payment.providerReference,
                paidAt: payment.paidAt,
            });
            if (result === 'not_possible')
                return { result, purchase, reason: 'hall_part_not_payable' };
            return { result, purchase: { ...purchase, endsAt: payment.paidAt ?? new Date() } };
        }
        if (payment.purpose === 'rent') {
            const result = await this.rent.markSharePaidFromCheckout(String(purchase.cycleId), userId, {
                amount: payment.amount,
                checkoutPaymentId: String(payment._id),
                method: payment.operator ?? payment.method,
                providerReference: payment.providerReference,
                paidAt: payment.paidAt,
            });
            if (result === 'not_possible')
                return { result, purchase, reason: 'rent_share_not_payable' };
            await this.payLandlord(payment, purchase);
            return { result, purchase: { ...purchase, endsAt: payment.paidAt ?? new Date() } };
        }
        if (payment.purpose === 'essentials') {
            const result = await this.essentials.markPaid(String(purchase.orderId), {
                checkoutPaymentId: String(payment._id),
                providerReference: payment.providerReference,
                method: payment.operator ?? payment.method,
                paidAt: payment.paidAt,
            });
            if (result === 'not_possible')
                return { result, purchase, reason: 'order_not_payable' };
            return { result, purchase: { ...purchase, endsAt: payment.paidAt ?? new Date() } };
        }
        if (payment.purpose === 'date_change') {
            const outcome = await this.dateChanges.applyPaid(String(purchase.changeId), {
                amount: payment.amount,
                providerReference: payment.providerReference,
                merchantInvoiceId: payment.merchantInvoiceId,
                paymentMethod: this.methodOf(payment),
                paidAt: payment.paidAt,
                checkoutPaymentId: String(payment._id),
            });
            if (!outcome.ok)
                return { result: 'not_possible', purchase, reason: outcome.reason };
            return { result: 'activated', purchase: { ...purchase, endsAt: outcome.checkOut } };
        }
        let tx = purchase.transactionId ? await this.transactions.findById(purchase.transactionId) : null;
        if (payment.purpose === 'subscription') {
            if (tx?.subscriptionId)
                return { result: 'already_done', purchase };
            if (!tx) {
                tx = await this.transactions.create({
                    userId: payment.userId,
                    amount: payment.amount,
                    currency: transaction_schema_1.Currency.XAF,
                    type: transaction_schema_1.TransactionType.SUBSCRIPTION,
                    status: transaction_schema_1.TransactionStatus.SUCCESS,
                    paymentMethod: this.methodOf(payment),
                    flutterwaveReference: payment.merchantInvoiceId,
                    description: `Subscription: ${purchase.label ?? purchase.planName}`,
                    metadata: { planName: purchase.planName, billingCycle: purchase.billingCycle, credit: purchase.credit ?? 0, checkoutPaymentId: String(payment._id) },
                    platformFee: payment.amount,
                    paymentProcessingFee: 0,
                    netAmount: payment.amount,
                    completedAt: payment.paidAt ?? new Date(),
                });
                purchase.transactionId = String(tx._id);
                await save(purchase);
            }
            const sub = await this.subscriptions.activateSubscription(String(tx._id));
            purchase.subscriptionId = String(sub._id);
            purchase.endsAt = sub.endDate;
            return { result: 'activated', purchase };
        }
        if (purchase.boostId) {
            const b = await this.boosts.findById(purchase.boostId).lean();
            if (b?.status === listing_boost_schema_1.BoostStatus.ACTIVE)
                return { result: 'already_done', purchase: { ...purchase, endsAt: b.endDate } };
        }
        let boostId = purchase.boostId;
        if (!boostId) {
            try {
                const { boost } = await this.listingBoosts.createBoostRequest(userId, {
                    propertyId: purchase.propertyId,
                    boostType: purchase.boostType,
                    duration: purchase.duration,
                });
                boostId = String(boost._id);
                purchase.boostId = boostId;
                await save(purchase);
            }
            catch (err) {
                return { result: 'not_possible', purchase, reason: String(err?.message ?? err) };
            }
        }
        if (!tx) {
            tx = await this.transactions.create({
                userId: payment.userId,
                amount: payment.amount,
                currency: transaction_schema_1.Currency.XAF,
                type: transaction_schema_1.TransactionType.BOOST_LISTING,
                status: transaction_schema_1.TransactionStatus.SUCCESS,
                paymentMethod: this.methodOf(payment),
                flutterwaveReference: payment.merchantInvoiceId,
                propertyId: new mongoose_2.Types.ObjectId(purchase.propertyId),
                boostId: new mongoose_2.Types.ObjectId(boostId),
                description: `Listing boost: ${purchase.boostType} (${purchase.duration}h)`,
                metadata: {
                    boostType: purchase.boostType,
                    duration: purchase.duration,
                    propertyTitle: purchase.propertyTitle,
                    includedInPlan: payment.method === 'plan_credit',
                    checkoutPaymentId: String(payment._id),
                },
                platformFee: payment.amount,
                paymentProcessingFee: 0,
                netAmount: payment.amount,
                completedAt: payment.paidAt ?? new Date(),
            });
            purchase.transactionId = String(tx._id);
            await save(purchase);
        }
        const boost = await this.listingBoosts.activateBoost(String(tx._id));
        purchase.endsAt = boost.endDate;
        return { result: 'activated', purchase };
    }
    async payLandlord(payment, purchase) {
        const landlordId = await this.rent.landlordOf(String(purchase.cycleId));
        if (!landlordId)
            throw new common_1.NotFoundException('Payment cycle not found');
        const { fee, landlordShare } = (0, split_payments_service_1.rentSplit)(payment.amount);
        const reference = `RENT-${payment._id}`;
        if (landlordShare > 0)
            await this.walletService.creditOnce(landlordId, landlordShare, `Rent: ${purchase.label ?? ''}`.trim(), reference);
        if (fee > 0) {
            await this.transactions.updateOne({ flutterwaveReference: reference, type: transaction_schema_1.TransactionType.COMMISSION }, {
                $setOnInsert: {
                    userId: new mongoose_2.Types.ObjectId(landlordId),
                    amount: fee,
                    currency: transaction_schema_1.Currency.XAF,
                    status: transaction_schema_1.TransactionStatus.SUCCESS,
                    paymentMethod: transaction_schema_1.PaymentMethod.WALLET,
                    description: `HoroHouse fee (10%) on rent: ${purchase.label ?? ''}`,
                    metadata: { cycleId: purchase.cycleId, leaseId: purchase.leaseId, rentPaid: payment.amount, landlordShare, checkoutPaymentId: String(payment._id) },
                    platformFee: fee,
                    paymentProcessingFee: 0,
                    netAmount: fee,
                    completedAt: payment.paidAt ?? new Date(),
                },
            }, { upsert: true });
        }
    }
    async activeBoostFor(propertyId) {
        return this.boosts
            .findOne({ propertyId: new mongoose_2.Types.ObjectId(propertyId), status: listing_boost_schema_1.BoostStatus.ACTIVE, endDate: { $gte: new Date() } })
            .select('endDate boostType')
            .lean();
    }
    methodOf(payment) {
        if (payment.method === 'card')
            return transaction_schema_1.PaymentMethod.CARD;
        if (payment.method === 'app_store')
            return transaction_schema_1.PaymentMethod.APP_STORE;
        if (payment.method === 'google_play')
            return transaction_schema_1.PaymentMethod.GOOGLE_PLAY;
        if (payment.method === 'wallet' || payment.method === 'plan_credit')
            return transaction_schema_1.PaymentMethod.WALLET;
        return payment.operator === 'orange_money' ? transaction_schema_1.PaymentMethod.ORANGE_MONEY : transaction_schema_1.PaymentMethod.MTN_MOMO;
    }
};
exports.PurchaseGateway = PurchaseGateway;
exports.PurchaseGateway = PurchaseGateway = PurchaseGateway_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(transaction_schema_1.Transaction.name)),
    __param(1, (0, mongoose_1.InjectModel)(listing_boost_schema_1.ListingBoost.name)),
    __param(2, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(3, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(4, (0, mongoose_1.InjectModel)(wallet_schema_1.Wallet.name)),
    __param(5, (0, mongoose_1.InjectModel)(subscription_schema_1.Subscription.name)),
    __param(6, (0, common_1.Inject)((0, common_1.forwardRef)(() => subscriptions_service_1.SubscriptionsService))),
    __param(7, (0, common_1.Inject)((0, common_1.forwardRef)(() => listing_boost_service_1.ListingBoostService))),
    __param(8, (0, common_1.Inject)((0, common_1.forwardRef)(() => wallet_service_1.WalletService))),
    __param(9, (0, common_1.Inject)((0, common_1.forwardRef)(() => booking_changes_service_1.BookingChangesService))),
    __param(12, (0, common_1.Inject)((0, common_1.forwardRef)(() => hall_bookings_service_1.HallBookingsService))),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, typeof (_d = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _d : Object, typeof (_e = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _e : Object, typeof (_f = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _f : Object, subscriptions_service_1.SubscriptionsService,
        listing_boost_service_1.ListingBoostService,
        wallet_service_1.WalletService,
        booking_changes_service_1.BookingChangesService,
        essentials_service_1.EssentialsService,
        split_payments_service_1.SplitPaymentsService,
        hall_bookings_service_1.HallBookingsService,
        host_plans_service_1.HostPlansService])
], PurchaseGateway);
//# sourceMappingURL=purchase.gateway.js.map