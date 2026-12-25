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
var HostPlansService_1;
var _a, _b, _c, _d, _e, _f, _g, _h, _j;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HostPlansService = exports.PlanLimitException = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const schedule_1 = require("@nestjs/schedule");
const crypto_1 = require("crypto");
const mongoose_2 = require("mongoose");
const subscription_schema_1 = require("../payments/schemas/subscription.schema");
const subscription_plan_schema_1 = require("../payments/schemas/subscription-plan.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const co_host_schema_1 = require("../co-hosts/schemas/co-host.schema");
const host_message_schema_1 = require("../host-messages/schemas/host-message.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const host_plan_tiers_1 = require("./host-plan-tiers");
const host_plan_state_schema_1 = require("./schemas/host-plan-state.schema");
class PlanLimitException extends common_1.ForbiddenException {
    constructor(resource, limit, plan, message) {
        super({ code: 'PLAN_LIMIT', resource, limit, plan, message });
    }
}
exports.PlanLimitException = PlanLimitException;
const DAY = 86_400_000;
const MIN_CHARGE = 500;
const PAID_LIKE = ['paid', 'trial', 'founding', 'referral'];
const monthKey = (d = new Date()) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
const cycleDays = (cycle) => (cycle === 'yearly' ? 365 : cycle === 'quarterly' ? 91 : cycle === 'weekly' ? 7 : 30);
const addCycle = (from, cycle) => {
    const d = new Date(from);
    if (cycle === 'yearly')
        d.setFullYear(d.getFullYear() + 1);
    else if (cycle === 'quarterly')
        d.setMonth(d.getMonth() + 3);
    else if (cycle === 'weekly')
        d.setDate(d.getDate() + 7);
    else
        d.setMonth(d.getMonth() + 1);
    return d;
};
let HostPlansService = HostPlansService_1 = class HostPlansService {
    subs;
    plans;
    states;
    counters;
    properties;
    coHosts;
    templates;
    users;
    bookings;
    notifications;
    logger = new common_1.Logger(HostPlansService_1.name);
    constructor(subs, plans, states, counters, properties, coHosts, templates, users, bookings, notifications) {
        this.subs = subs;
        this.plans = plans;
        this.states = states;
        this.counters = counters;
        this.properties = properties;
        this.coHosts = coHosts;
        this.templates = templates;
        this.users = users;
        this.bookings = bookings;
        this.notifications = notifications;
    }
    async activeSubscription(userId) {
        const uid = new mongoose_2.Types.ObjectId(userId);
        const now = new Date();
        const active = await this.subs
            .findOne({ userId: uid, status: subscription_schema_1.SubscriptionStatus.ACTIVE, $or: [{ endDate: { $gt: now } }, { endDate: null }] })
            .sort({ createdAt: -1 });
        if (active)
            return active;
        const due = await this.subs.findOneAndUpdate({ userId: uid, status: subscription_schema_1.SubscriptionStatus.SCHEDULED, startDate: { $lte: now }, endDate: { $gt: now } }, { $set: { status: subscription_schema_1.SubscriptionStatus.ACTIVE } }, { new: true, sort: { startDate: 1 } });
        if (due)
            await this.syncBadge(userId).catch(() => undefined);
        return due;
    }
    async scheduledSubscription(userId) {
        return this.subs.findOne({ userId: new mongoose_2.Types.ObjectId(userId), status: subscription_schema_1.SubscriptionStatus.SCHEDULED }).sort({ startDate: 1 });
    }
    async planOf(userId) {
        const sub = await this.activeSubscription(userId);
        const plan = sub && (0, host_plan_tiers_1.isHostPlanName)(sub.plan) ? sub.plan : 'host_free';
        return { plan, tier: (0, host_plan_tiers_1.tierOf)(plan), sub };
    }
    async state(userId) {
        return this.states.findOneAndUpdate({ userId: new mongoose_2.Types.ObjectId(userId) }, { $setOnInsert: { userId: new mongoose_2.Types.ObjectId(userId) } }, { upsert: true, new: true });
    }
    nameOf(plan) {
        return { host_free: 'Free', host_starter: 'Starter', host_growth: 'Growth', host_pro: 'Pro', host_elite: 'Elite' }[plan];
    }
    nextPlanFor(current, ok) {
        for (const p of host_plan_tiers_1.HOST_PLAN_ORDER.slice(host_plan_tiers_1.HOST_PLAN_ORDER.indexOf(current) + 1))
            if (ok((0, host_plan_tiers_1.tierOf)(p)))
                return p;
        return null;
    }
    limitError(resource, limit, plan, ok, what) {
        const next = this.nextPlanFor(plan, ok);
        const msg = next
            ? `Your ${this.nameOf(plan)} plan includes ${what}. Upgrade to ${this.nameOf(next)} for more.`
            : `You've reached the most your plan allows (${what}).`;
        return new PlanLimitException(resource, limit, next ?? plan, msg);
    }
    async listingCount(userId) {
        return this.properties.countDocuments({ ownerId: new mongoose_2.Types.ObjectId(userId), approvalStatus: { $ne: 'rejected' } });
    }
    async assertCanAddListing(userId) {
        const { plan, tier } = await this.planOf(userId);
        if (tier.maxListings === -1)
            return;
        const used = await this.listingCount(userId);
        if (used >= tier.maxListings) {
            throw this.limitError('listings', tier.maxListings, plan, (t) => t.maxListings === -1 || t.maxListings > used, `${tier.maxListings} listings`);
        }
    }
    async coHostCount(ownerId) {
        const ids = await this.properties.find({ ownerId: new mongoose_2.Types.ObjectId(ownerId) }).distinct('_id');
        return this.coHosts.countDocuments({ propertyId: { $in: ids }, open: true });
    }
    async assertCanAddCoHost(ownerId) {
        const { plan, tier } = await this.planOf(ownerId);
        if (tier.maxCoHosts === -1)
            return;
        const used = await this.coHostCount(ownerId);
        if (used >= tier.maxCoHosts) {
            throw this.limitError('co_hosts', tier.maxCoHosts, plan, (t) => t.maxCoHosts === -1 || t.maxCoHosts > used, `${tier.maxCoHosts} co-host${tier.maxCoHosts === 1 ? '' : 's'}`);
        }
    }
    async scheduledCount(userId) {
        return this.templates.countDocuments({ hostId: new mongoose_2.Types.ObjectId(userId), kind: host_message_schema_1.TemplateKind.SCHEDULED });
    }
    async assertCanAddScheduled(userId) {
        const { plan, tier } = await this.planOf(userId);
        if (tier.maxScheduledMessages === -1)
            return;
        const used = await this.scheduledCount(userId);
        if (used >= tier.maxScheduledMessages) {
            throw this.limitError('scheduled_messages', tier.maxScheduledMessages, plan, (t) => t.maxScheduledMessages === -1 || t.maxScheduledMessages > used, `${tier.maxScheduledMessages} automatic messages`);
        }
    }
    async assertPromoCodes(userId) {
        const { plan, tier } = await this.planOf(userId);
        if (!tier.promoCodes)
            throw this.limitError('promo_codes', 0, plan, (t) => t.promoCodes, 'no promo codes');
    }
    async canUsePromoCodes(userId) {
        return (await this.planOf(userId)).tier.promoCodes;
    }
    async smartPricingFor(ownerId, propertyId) {
        const { plan, tier } = await this.planOf(ownerId);
        if (tier.smartPricingListings === -1)
            return { allowed: true, limit: -1, plan };
        if (tier.smartPricingListings === 0)
            return { allowed: false, limit: 0, plan };
        const first = await this.properties
            .find({ ownerId: new mongoose_2.Types.ObjectId(ownerId), approvalStatus: { $ne: 'rejected' } })
            .sort({ createdAt: 1 })
            .limit(tier.smartPricingListings)
            .distinct('_id');
        return { allowed: first.some((id) => String(id) === String(propertyId)), limit: tier.smartPricingListings, plan };
    }
    async takeAiWriter(userId) {
        const { plan, tier } = await this.planOf(userId);
        if (tier.aiWriterLimit === -1)
            return { remaining: -1 };
        const uid = new mongoose_2.Types.ObjectId(userId);
        await this.state(userId);
        if (tier.aiWriterPeriod === 'lifetime') {
            const row = await this.states.findOneAndUpdate({ userId: uid, aiWriterLifetime: { $lt: tier.aiWriterLimit } }, { $inc: { aiWriterLifetime: 1 } }, { new: true });
            if (!row)
                throw this.limitError('ai_writer', tier.aiWriterLimit, plan, (t) => t.aiWriterLimit === -1 || t.aiWriterPeriod === 'month', `${tier.aiWriterLimit} free AI writes`);
            return { remaining: tier.aiWriterLimit - row.aiWriterLifetime };
        }
        const month = monthKey();
        await this.states.updateOne({ userId: uid, aiWriterMonth: { $ne: month } }, { $set: { aiWriterMonth: month, aiWriterMonthUses: 0 } });
        const row = await this.states.findOneAndUpdate({ userId: uid, aiWriterMonth: month, aiWriterMonthUses: { $lt: tier.aiWriterLimit } }, { $inc: { aiWriterMonthUses: 1 } }, { new: true });
        if (!row)
            throw this.limitError('ai_writer', tier.aiWriterLimit, plan, (t) => t.aiWriterLimit === -1 || t.aiWriterLimit > tier.aiWriterLimit, `${tier.aiWriterLimit} AI writes a month`);
        return { remaining: tier.aiWriterLimit - row.aiWriterMonthUses };
    }
    async giveBackAiWriter(userId) {
        const { tier } = await this.planOf(userId);
        if (tier.aiWriterLimit === -1)
            return;
        const field = tier.aiWriterPeriod === 'lifetime' ? 'aiWriterLifetime' : 'aiWriterMonthUses';
        await this.states.updateOne({ userId: new mongoose_2.Types.ObjectId(userId), [field]: { $gt: 0 } }, { $inc: { [field]: -1 } });
    }
    async payoutHoldHours(hostId) {
        try {
            return (await this.planOf(hostId)).tier.payoutHoldHours;
        }
        catch {
            return 24;
        }
    }
    async supportTier(userId) {
        return (await this.planOf(userId)).tier.support;
    }
    async supportTiers(userIds) {
        const ids = [...new Set(userIds.filter((x) => mongoose_2.Types.ObjectId.isValid(x)))].map((x) => new mongoose_2.Types.ObjectId(x));
        const now = new Date();
        const rows = await this.subs
            .find({ userId: { $in: ids }, status: subscription_schema_1.SubscriptionStatus.ACTIVE, endDate: { $gt: now } })
            .select('userId plan')
            .lean();
        const out = {};
        for (const r of rows) {
            const t = (0, host_plan_tiers_1.tierOf)(r.plan).support;
            const prev = out[String(r.userId)];
            if (!prev || t === 'dedicated' || (t === 'priority' && prev === 'standard'))
                out[String(r.userId)] = t;
        }
        return out;
    }
    async welcomeBoostLeft(userId) {
        const { tier } = await this.planOf(userId);
        if (!tier.welcomeBoost)
            return false;
        const st = await this.states.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).select('welcomeBoostUsedAt').lean();
        return !st?.welcomeBoostUsedAt;
    }
    async takeWelcomeBoost(userId) {
        if (!(await this.welcomeBoostLeft(userId)))
            return false;
        await this.state(userId);
        const res = await this.states.updateOne({ userId: new mongoose_2.Types.ObjectId(userId), welcomeBoostUsedAt: { $exists: false } }, { $set: { welcomeBoostUsedAt: new Date() } });
        return res.modifiedCount === 1;
    }
    async giveBackWelcomeBoost(userId) {
        await this.states.updateOne({ userId: new mongoose_2.Types.ObjectId(userId) }, { $unset: { welcomeBoostUsedAt: 1 } });
    }
    async priceOf(plan, cycle) {
        const doc = await this.plans.findOne({ name: plan }).select('pricing').lean();
        return Number(doc?.pricing?.[cycle] ?? 0) || 0;
    }
    creditOf(sub, at = new Date()) {
        if (!sub || !(sub.price > 0) || !sub.startDate || !sub.endDate)
            return 0;
        const total = sub.endDate.getTime() - sub.startDate.getTime();
        const left = sub.endDate.getTime() - at.getTime();
        if (total <= 0 || left <= 0)
            return 0;
        return Math.floor((sub.price * left) / total);
    }
    async planChange(userId, planName, cycle) {
        if (!(0, host_plan_tiers_1.isHostPlanName)(planName))
            throw new common_1.BadRequestException('Unknown plan');
        const price = await this.priceOf(planName, cycle);
        if (!(price > 0))
            throw new common_1.BadRequestException({ code: 'PLAN_NOT_PAYABLE', message: 'This plan cannot be paid for this period.' });
        const sub = await this.activeSubscription(userId);
        const now = new Date();
        if (!sub || !(0, host_plan_tiers_1.isHostPlanName)(sub.plan))
            return { kind: 'new', credit: 0, price, amount: price, startsAt: now };
        const scheduled = await this.scheduledSubscription(userId);
        const currentRank = host_plan_tiers_1.HOST_PLAN_ORDER.indexOf(sub.plan);
        const newRank = host_plan_tiers_1.HOST_PLAN_ORDER.indexOf(planName);
        const endsAt = sub.endDate ?? now;
        if (newRank > currentRank) {
            const credit = Math.min(this.creditOf(sub, now), price - MIN_CHARGE);
            return { kind: 'upgrade', credit: Math.max(0, credit), price, amount: Math.max(MIN_CHARGE, price - Math.max(0, credit)), startsAt: now };
        }
        if (scheduled) {
            throw new common_1.ConflictException({
                code: 'PLAN_ALREADY_PLANNED',
                message: `Your next plan is already set to start on ${scheduled.startDate?.toISOString().slice(0, 10)}.`,
            });
        }
        return { kind: newRank === currentRank ? 'renew' : 'downgrade', credit: 0, price, amount: price, startsAt: endsAt };
    }
    async applyPaidPlan(params) {
        const { userId, planName, cycle } = params;
        const price = await this.priceOf(planName, cycle);
        const current = await this.activeSubscription(userId);
        const now = new Date();
        const rank = (p) => host_plan_tiers_1.HOST_PLAN_ORDER.indexOf(p);
        const isUp = !current || !(0, host_plan_tiers_1.isHostPlanName)(current.plan) || rank(planName) > rank(current.plan);
        const creditNow = isUp && current ? this.creditOf(current, now) : 0;
        const dayValue = current && current.price > 0 ? Math.ceil(current.price / cycleDays(current.billingCycle)) : 0;
        const allowedCredit = Math.min(Math.max(0, params.creditClaimed), creditNow + dayValue);
        if (!(price > 0) || params.amountPaid < Math.max(MIN_CHARGE, price - allowedCredit)) {
            this.logger.error(`Plan ${planName}/${cycle} paid ${params.amountPaid}, costs ${price} (credit ${allowedCredit})`);
            throw new common_1.BadRequestException('Amount paid does not match the plan price');
        }
        const startDate = isUp ? now : current?.endDate && current.endDate > now ? current.endDate : now;
        const endDate = addCycle(startDate, cycle);
        if (isUp && current) {
            current.status = subscription_schema_1.SubscriptionStatus.CANCELLED;
            current.cancelledAt = now;
            current.cancellationReason = `Moved to ${planName}`;
            await current.save();
        }
        const sub = await this.subs.create({
            userId: new mongoose_2.Types.ObjectId(userId),
            plan: planName,
            status: startDate > now ? subscription_schema_1.SubscriptionStatus.SCHEDULED : subscription_schema_1.SubscriptionStatus.ACTIVE,
            billingCycle: cycle,
            price: params.amountPaid + allowedCredit,
            currency: params.currency ?? 'XAF',
            features: params.features,
            startDate,
            endDate,
            nextBillingDate: endDate,
            autoRenew: false,
            lastPaymentTransactionId: params.transactionId,
            lastPaymentDate: now,
            previousSubscriptionId: current?._id,
            upgradedFrom: current?.plan,
            metadata: { kind: 'paid', creditApplied: allowedCredit },
        });
        await this.syncBadge(userId).catch(() => undefined);
        return sub;
    }
    async grant(userId, plan, days, kind) {
        const now = new Date();
        const current = await this.activeSubscription(userId);
        if (current && (0, host_plan_tiers_1.isHostPlanName)(current.plan) && current.plan !== 'host_free') {
            current.endDate = new Date((current.endDate ?? now).getTime() + days * DAY);
            current.nextBillingDate = current.endDate;
            current.metadata = { ...(current.metadata ?? {}), extendedBy: [...(current.metadata?.extendedBy ?? []), { kind, days, at: now }] };
            current.markModified('metadata');
            await current.save();
            return current;
        }
        const planDoc = await this.plans.findOne({ name: plan }).select('features').lean();
        const sub = await this.subs.create({
            userId: new mongoose_2.Types.ObjectId(userId),
            plan,
            status: subscription_schema_1.SubscriptionStatus.ACTIVE,
            billingCycle: 'monthly',
            price: 0,
            currency: 'XAF',
            features: planDoc?.features ?? {},
            startDate: now,
            endDate: new Date(now.getTime() + days * DAY),
            autoRenew: false,
            metadata: { kind },
        });
        await this.syncBadge(userId).catch(() => undefined);
        return sub;
    }
    async assertHost(userId) {
        const user = await this.users.findById(userId).select('role name').lean();
        if (!user)
            throw new common_1.NotFoundException('Account not found');
        if (!['host', 'admin'].includes(String(user.role)))
            throw new common_1.ForbiddenException('Hosting plans are for hosts');
        return user;
    }
    async hadAnyHostPlan(userId) {
        return !!(await this.subs.exists({ userId: new mongoose_2.Types.ObjectId(userId), plan: { $in: host_plan_tiers_1.HOST_PLAN_ORDER.slice(1) } }));
    }
    async trialOffer(userId) {
        const st = await this.states.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).select('trialUsedAt').lean();
        const eligible = !st?.trialUsedAt && !(await this.hadAnyHostPlan(userId));
        return { eligible, days: host_plan_tiers_1.TRIAL_DAYS, plans: host_plan_tiers_1.TRIAL_PLANS };
    }
    async startTrial(userId, planName) {
        await this.assertHost(userId);
        if (!host_plan_tiers_1.TRIAL_PLANS.includes(planName))
            throw new common_1.BadRequestException('The free month is for Starter or Growth');
        if (!(await this.trialOffer(userId)).eligible)
            throw new common_1.ConflictException({ code: 'TRIAL_USED', message: 'The free month is for hosts who never had a plan.' });
        await this.state(userId);
        const claimed = await this.states.updateOne({ userId: new mongoose_2.Types.ObjectId(userId), trialUsedAt: { $exists: false } }, { $set: { trialUsedAt: new Date(), trialPlan: planName } });
        if (claimed.modifiedCount !== 1)
            throw new common_1.ConflictException({ code: 'TRIAL_USED', message: 'Your free month was already used.' });
        return this.grant(userId, planName, host_plan_tiers_1.TRIAL_DAYS, 'trial');
    }
    async foundingOffer(userId) {
        const counter = await this.counters.findById('founding').lean();
        const spotsLeft = Math.max(0, host_plan_tiers_1.FOUNDING_SPOTS - (counter?.count ?? 0));
        const st = await this.states.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).select('foundingClaimedAt').lean();
        const base = { spotsLeft, days: host_plan_tiers_1.FOUNDING_DAYS };
        if (st?.foundingClaimedAt)
            return { ...base, eligible: false, reason: 'claimed' };
        if (spotsLeft <= 0)
            return { ...base, eligible: false, reason: 'full' };
        if ((await this.listingCount(userId)) === 0)
            return { ...base, eligible: false, reason: 'no_listing' };
        const sub = await this.activeSubscription(userId);
        if (sub && (0, host_plan_tiers_1.isHostPlanName)(sub.plan) && sub.plan !== 'host_free')
            return { ...base, eligible: false, reason: 'on_plan' };
        return { ...base, eligible: true };
    }
    async claimFounding(userId) {
        await this.assertHost(userId);
        const offer = await this.foundingOffer(userId);
        if (!offer.eligible) {
            const msg = {
                claimed: 'You are already a founding host.',
                full: 'All founding host places are taken.',
                no_listing: 'Publish your first listing to claim it.',
                on_plan: 'Claim it when your current plan ends.',
            }[offer.reason ?? 'claimed'];
            throw new common_1.ConflictException({ code: 'FOUNDING_NOT_AVAILABLE', reason: offer.reason, message: msg });
        }
        await this.state(userId);
        const mine = await this.states.updateOne({ userId: new mongoose_2.Types.ObjectId(userId), foundingClaimedAt: { $exists: false } }, { $set: { foundingClaimedAt: new Date() } });
        if (mine.modifiedCount !== 1)
            throw new common_1.ConflictException({ code: 'FOUNDING_NOT_AVAILABLE', reason: 'claimed', message: 'You are already a founding host.' });
        try {
            const seat = await this.counters.findOneAndUpdate({ _id: 'founding', count: { $lt: host_plan_tiers_1.FOUNDING_SPOTS } }, { $inc: { count: 1 } }, { upsert: true, new: true });
            if (!seat)
                throw new Error('full');
        }
        catch {
            await this.states.updateOne({ userId: new mongoose_2.Types.ObjectId(userId) }, { $unset: { foundingClaimedAt: 1 } });
            throw new common_1.ConflictException({ code: 'FOUNDING_NOT_AVAILABLE', reason: 'full', message: 'All founding host places are taken.' });
        }
        return this.grant(userId, host_plan_tiers_1.FOUNDING_PLAN, host_plan_tiers_1.FOUNDING_DAYS, 'founding');
    }
    async referralCode(userId) {
        const st = await this.state(userId);
        if (st.referralCode)
            return st.referralCode;
        for (let i = 0; i < 5; i++) {
            const code = 'HOST' + (0, crypto_1.randomBytes)(3).toString('hex').toUpperCase();
            try {
                const row = await this.states.findOneAndUpdate({ userId: new mongoose_2.Types.ObjectId(userId), referralCode: { $exists: false } }, { $set: { referralCode: code } }, { new: true });
                if (row?.referralCode)
                    return row.referralCode;
                const again = await this.states.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).select('referralCode').lean();
                if (again?.referralCode)
                    return again.referralCode;
            }
            catch (err) {
                if (err?.code !== 11000)
                    throw err;
            }
        }
        throw new common_1.ConflictException('Could not make a code. Try again.');
    }
    async applyReferral(userId, rawCode) {
        await this.assertHost(userId);
        const code = String(rawCode ?? '').trim().toUpperCase();
        if (!/^HOST[0-9A-F]{6}$/.test(code))
            throw new common_1.BadRequestException({ code: 'BAD_CODE', message: 'This code does not exist.' });
        const owner = await this.states.findOne({ referralCode: code }).select('userId').lean();
        if (!owner)
            throw new common_1.NotFoundException({ code: 'BAD_CODE', message: 'This code does not exist.' });
        if (String(owner.userId) === String(userId))
            throw new common_1.BadRequestException({ code: 'OWN_CODE', message: 'You can’t use your own code.' });
        if (await this.properties.exists({ ownerId: new mongoose_2.Types.ObjectId(userId), approvalStatus: 'approved' })) {
            throw new common_1.ConflictException({ code: 'TOO_LATE', message: 'Codes are for hosts who haven’t published a listing yet.' });
        }
        await this.state(userId);
        const res = await this.states.updateOne({ userId: new mongoose_2.Types.ObjectId(userId), referredBy: { $exists: false } }, { $set: { referredBy: owner.userId, referredAt: new Date() } });
        if (res.modifiedCount !== 1)
            throw new common_1.ConflictException({ code: 'ALREADY_REFERRED', message: 'You already entered a code.' });
    }
    async onListingApproved(ownerId) {
        try {
            const approved = await this.properties.countDocuments({ ownerId: new mongoose_2.Types.ObjectId(ownerId), approvalStatus: 'approved' });
            if (approved !== 1)
                return;
            const st = await this.states.findOneAndUpdate({ userId: new mongoose_2.Types.ObjectId(ownerId), referredBy: { $exists: true }, referralRewardedAt: { $exists: false } }, { $set: { referralRewardedAt: new Date() } }, { new: true });
            if (!st?.referredBy)
                return;
            const referrerId = String(st.referredBy);
            const ref = await this.states.findOneAndUpdate({ userId: st.referredBy, referralRewards: { $lt: host_plan_tiers_1.REFERRAL_MAX_REWARDS } }, { $inc: { referralRewards: 1 } }, { new: true });
            if (!ref)
                return;
            await this.grant(referrerId, host_plan_tiers_1.REFERRAL_PLAN, host_plan_tiers_1.REFERRAL_DAYS, 'referral');
            const newHost = await this.users.findById(ownerId).select('name').lean();
            await this.notify(referrerId, {
                title: 'You earned a free month',
                message: `${newHost?.name ?? 'A host you invited'} published their first listing. Enjoy a month of Starter, on us.`,
                fr: { title: 'Vous avez gagné un mois offert', message: `${newHost?.name ?? 'Un hôte que vous avez invité'} a publié sa première annonce. Profitez d’un mois Starter offert.` },
            });
        }
        catch (err) {
            this.logger.warn(`Referral reward for ${ownerId} failed: ${err?.message}`);
        }
    }
    async overview(userId) {
        const { plan, tier, sub } = await this.planOf(userId);
        const st = (await this.state(userId)).toObject();
        const [listings, coHosts, scheduled, scheduledSub, trial, founding, code, welcome] = await Promise.all([
            this.listingCount(userId),
            this.coHostCount(userId),
            this.scheduledCount(userId),
            this.scheduledSubscription(userId),
            this.trialOffer(userId),
            this.foundingOffer(userId),
            this.referralCode(userId),
            this.welcomeBoostLeft(userId),
        ]);
        const aiUsed = tier.aiWriterPeriod === 'lifetime' ? st.aiWriterLifetime ?? 0 : st.aiWriterMonth === monthKey() ? st.aiWriterMonthUses ?? 0 : 0;
        const boostsUsed = sub?.boostsUsed ?? 0;
        const changes = {};
        for (const p of host_plan_tiers_1.HOST_PLAN_ORDER.slice(1)) {
            changes[p] = {};
            for (const c of ['monthly', 'yearly']) {
                try {
                    changes[p][c] = await this.planChange(userId, p, c);
                }
                catch (err) {
                    changes[p][c] = { error: err?.response?.code ?? 'UNAVAILABLE' };
                }
            }
        }
        const kind = sub?.metadata?.kind ?? (sub ? 'paid' : 'free');
        return {
            plan,
            kind,
            tier,
            subscription: sub
                ? { id: String(sub._id), plan: sub.plan, billingCycle: sub.billingCycle, startDate: sub.startDate, endDate: sub.endDate, price: sub.price, kind }
                : null,
            next: scheduledSub ? { plan: scheduledSub.plan, billingCycle: scheduledSub.billingCycle, startDate: scheduledSub.startDate, endDate: scheduledSub.endDate } : null,
            usage: {
                listings: { used: listings, limit: tier.maxListings },
                boosts: { used: boostsUsed, limit: tier.boostsPerMonth, welcomeLeft: welcome },
                coHosts: { used: coHosts, limit: tier.maxCoHosts },
                scheduledMessages: { used: scheduled, limit: tier.maxScheduledMessages },
                aiWriter: { used: aiUsed, limit: tier.aiWriterLimit, period: tier.aiWriterPeriod },
                smartPricing: { limit: tier.smartPricingListings },
            },
            changes,
            offers: {
                trial,
                founding,
                referral: {
                    code,
                    rewards: st.referralRewards ?? 0,
                    maxRewards: host_plan_tiers_1.REFERRAL_MAX_REWARDS,
                    days: host_plan_tiers_1.REFERRAL_DAYS,
                    enteredCode: !!st.referredBy,
                    canEnterCode: !st.referredBy && !(await this.properties.exists({ ownerId: new mongoose_2.Types.ObjectId(userId), approvalStatus: 'approved' })),
                },
            },
            dedicatedContact: tier.support === 'dedicated' ? process.env.ELITE_SUPPORT_PHONE || null : null,
        };
    }
    async syncBadge(userId) {
        const now = new Date();
        const sub = await this.subs
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId), status: subscription_schema_1.SubscriptionStatus.ACTIVE, endDate: { $gt: now } })
            .select('plan')
            .sort({ createdAt: -1 })
            .lean();
        const badge = sub ? (0, host_plan_tiers_1.tierOf)(sub.plan).badge : null;
        await this.users.updateOne({ _id: new mongoose_2.Types.ObjectId(userId) }, badge ? { $set: { 'hostProfile.planBadge': badge } } : { $unset: { 'hostProfile.planBadge': 1 } });
    }
    async refreshSuperhosts() {
        try {
            const stays = await this.bookings.aggregate([
                { $match: { status: 'completed' } },
                { $group: { _id: '$hostId', n: { $sum: 1 } } },
                { $match: { n: { $gte: 10 } } },
            ]);
            const ratings = await this.properties.aggregate([
                { $match: { ownerId: { $in: stays.map((s) => s._id) }, averageRating: { $gt: 0 } } },
                { $group: { _id: '$ownerId', r: { $avg: '$averageRating' } } },
            ]);
            const good = ratings.filter((r) => r.r >= 4.8).map((r) => r._id);
            await this.users.updateMany({ 'hostProfile.isSuperhost': true, _id: { $nin: good } }, { $set: { 'hostProfile.isSuperhost': false } });
            await this.users.updateMany({ _id: { $in: good }, 'hostProfile.isSuperhost': { $ne: true } }, { $set: { 'hostProfile.isSuperhost': true, 'hostProfile.superhostSince': new Date() } });
        }
        catch (err) {
            this.logger.warn(`Superhost refresh failed: ${err?.message}`);
        }
    }
    async runPlanLifecycle() {
        const now = new Date();
        try {
            const ended = await this.subs.find({ status: subscription_schema_1.SubscriptionStatus.ACTIVE, endDate: { $lte: now }, plan: { $in: host_plan_tiers_1.HOST_PLAN_ORDER } }).limit(500);
            for (const sub of ended) {
                sub.status = subscription_schema_1.SubscriptionStatus.EXPIRED;
                await sub.save();
                const userId = String(sub.userId);
                const next = await this.activeSubscription(userId);
                await this.syncBadge(userId).catch(() => undefined);
                if (!next) {
                    await this.notify(userId, {
                        title: 'Your plan has ended',
                        message: `Your ${this.nameOf(sub.plan)} plan ended. You're on Free now; your listings stay online. Renew any time.`,
                        fr: { title: 'Votre formule est terminée', message: `Votre formule ${this.nameOf(sub.plan)} est terminée. Vous êtes maintenant sur Gratuit ; vos annonces restent en ligne. Renouvelez quand vous voulez.` },
                    });
                }
            }
            for (const days of [7, 1]) {
                const soon = await this.subs
                    .find({
                    status: subscription_schema_1.SubscriptionStatus.ACTIVE,
                    plan: { $in: host_plan_tiers_1.HOST_PLAN_ORDER },
                    endDate: { $gt: now, $lte: new Date(now.getTime() + days * DAY) },
                    [`metadata.reminded${days}`]: { $ne: true },
                })
                    .limit(500);
                for (const sub of soon) {
                    await this.subs.updateOne({ _id: sub._id }, { $set: { [`metadata.reminded${days}`]: true } });
                    if (await this.scheduledSubscription(String(sub.userId)))
                        continue;
                    const name = this.nameOf(sub.plan);
                    const kind = sub.metadata?.kind;
                    await this.notify(String(sub.userId), {
                        title: days === 1 ? `Your ${name} plan ends tomorrow` : `Your ${name} plan ends in ${days} days`,
                        message: kind === 'trial' ? 'Your free month is almost over. Choose a plan to keep its tools.' : 'Renew now to keep your boosts, tools and limits.',
                        fr: {
                            title: days === 1 ? `Votre formule ${name} se termine demain` : `Votre formule ${name} se termine dans ${days} jours`,
                            message: kind === 'trial' ? 'Votre mois gratuit se termine bientôt. Choisissez une formule pour garder ses outils.' : 'Renouvelez maintenant pour garder vos boosts, outils et limites.',
                        },
                    });
                }
            }
        }
        catch (err) {
            this.logger.error(`Plan lifecycle failed: ${err?.message}`);
        }
    }
    async notify(userId, p) {
        try {
            await this.notifications.create({ userId, type: notification_schema_1.NotificationType.SYSTEM, title: p.title, message: p.message, link: '/host/subscription', fr: p.fr });
        }
        catch (err) {
            this.logger.warn(`Plan notification to ${userId} failed: ${err?.message}`);
        }
    }
    isPaidLike(kind) {
        return PAID_LIKE.includes(String(kind));
    }
};
exports.HostPlansService = HostPlansService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_DAY_AT_3AM),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HostPlansService.prototype, "refreshSuperhosts", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_HOUR),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HostPlansService.prototype, "runPlanLifecycle", null);
exports.HostPlansService = HostPlansService = HostPlansService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(subscription_schema_1.Subscription.name)),
    __param(1, (0, mongoose_1.InjectModel)(subscription_plan_schema_1.SubscriptionPlanModel.name)),
    __param(2, (0, mongoose_1.InjectModel)(host_plan_state_schema_1.HostPlanState.name)),
    __param(3, (0, mongoose_1.InjectModel)(host_plan_state_schema_1.HostPlanCounter.name)),
    __param(4, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(5, (0, mongoose_1.InjectModel)(co_host_schema_1.CoHost.name)),
    __param(6, (0, mongoose_1.InjectModel)(host_message_schema_1.HostMessageTemplate.name)),
    __param(7, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(8, (0, mongoose_1.InjectModel)(booking_schema_1.Booking.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, typeof (_d = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _d : Object, typeof (_e = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _e : Object, typeof (_f = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _f : Object, typeof (_g = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _g : Object, typeof (_h = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _h : Object, typeof (_j = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _j : Object, notifications_service_1.NotificationsService])
], HostPlansService);
//# sourceMappingURL=host-plans.service.js.map