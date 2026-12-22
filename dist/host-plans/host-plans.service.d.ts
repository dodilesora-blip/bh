import { ForbiddenException } from '@nestjs/common';
import { Model, Types } from 'mongoose';
import { SubscriptionDocument } from '../payments/schemas/subscription.schema';
import { SubscriptionPlanDocument } from '../payments/schemas/subscription-plan.schema';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { CoHostDocument } from '../co-hosts/schemas/co-host.schema';
import { HostMessageTemplateDocument } from '../host-messages/schemas/host-message.schema';
import { UserDocument } from '../users/schemas/user.schema';
import { BookingDocument } from '../bookings/schema/booking.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { HostPlanName, HostTier } from './host-plan-tiers';
import { HostPlanCounterDocument, HostPlanStateDocument } from './schemas/host-plan-state.schema';
export type LimitResource = 'listings' | 'co_hosts' | 'scheduled_messages' | 'promo_codes' | 'ai_writer' | 'smart_pricing' | 'insights';
export declare class PlanLimitException extends ForbiddenException {
    constructor(resource: LimitResource, limit: number, plan: string, message: string);
}
export type PlanChangeKind = 'new' | 'upgrade' | 'renew' | 'downgrade';
export interface PlanChange {
    kind: PlanChangeKind;
    credit: number;
    price: number;
    amount: number;
    startsAt: Date;
}
export declare class HostPlansService {
    private readonly subs;
    private readonly plans;
    private readonly states;
    private readonly counters;
    private readonly properties;
    private readonly coHosts;
    private readonly templates;
    private readonly users;
    private readonly bookings;
    private readonly notifications;
    private readonly logger;
    constructor(subs: Model<SubscriptionDocument>, plans: Model<SubscriptionPlanDocument>, states: Model<HostPlanStateDocument>, counters: Model<HostPlanCounterDocument>, properties: Model<PropertyDocument>, coHosts: Model<CoHostDocument>, templates: Model<HostMessageTemplateDocument>, users: Model<UserDocument>, bookings: Model<BookingDocument>, notifications: NotificationsService);
    activeSubscription(userId: string): Promise<SubscriptionDocument | null>;
    scheduledSubscription(userId: string): Promise<SubscriptionDocument | null>;
    planOf(userId: string): Promise<{
        plan: HostPlanName;
        tier: HostTier;
        sub: SubscriptionDocument | null;
    }>;
    private state;
    private nameOf;
    private nextPlanFor;
    private limitError;
    listingCount(userId: string): Promise<number>;
    assertCanAddListing(userId: string): Promise<void>;
    coHostCount(ownerId: string): Promise<number>;
    assertCanAddCoHost(ownerId: string): Promise<void>;
    scheduledCount(userId: string): Promise<number>;
    assertCanAddScheduled(userId: string): Promise<void>;
    assertPromoCodes(userId: string): Promise<void>;
    canUsePromoCodes(userId: string): Promise<boolean>;
    smartPricingFor(ownerId: string, propertyId: string): Promise<{
        allowed: boolean;
        limit: number;
        plan: HostPlanName;
    }>;
    takeAiWriter(userId: string): Promise<{
        remaining: number;
    }>;
    giveBackAiWriter(userId: string): Promise<void>;
    payoutHoldHours(hostId: string): Promise<number>;
    supportTier(userId: string): Promise<HostTier['support']>;
    supportTiers(userIds: string[]): Promise<Record<string, HostTier['support']>>;
    welcomeBoostLeft(userId: string): Promise<boolean>;
    takeWelcomeBoost(userId: string): Promise<boolean>;
    giveBackWelcomeBoost(userId: string): Promise<void>;
    priceOf(plan: string, cycle: string): Promise<number>;
    creditOf(sub: SubscriptionDocument | null, at?: Date): number;
    planChange(userId: string, planName: string, cycle: string): Promise<PlanChange>;
    applyPaidPlan(params: {
        userId: string;
        planName: string;
        cycle: string;
        amountPaid: number;
        creditClaimed: number;
        transactionId: Types.ObjectId;
        currency?: string;
        features: any;
    }): Promise<SubscriptionDocument>;
    private grant;
    private assertHost;
    private hadAnyHostPlan;
    trialOffer(userId: string): Promise<{
        eligible: boolean;
        days: number;
        plans: HostPlanName[];
    }>;
    startTrial(userId: string, planName: string): Promise<SubscriptionDocument>;
    foundingOffer(userId: string): Promise<{
        eligible: boolean;
        spotsLeft: number;
        reason?: 'claimed' | 'full' | 'no_listing' | 'on_plan';
        days: number;
    }>;
    claimFounding(userId: string): Promise<SubscriptionDocument>;
    referralCode(userId: string): Promise<string>;
    applyReferral(userId: string, rawCode: string): Promise<void>;
    onListingApproved(ownerId: string): Promise<void>;
    overview(userId: string): Promise<{
        plan: HostPlanName;
        kind: any;
        tier: HostTier;
        subscription: {
            id: string;
            plan: import("../payments/schemas/subscription.schema").SubscriptionPlan;
            billingCycle: import("../payments/schemas/subscription.schema").BillingCycle;
            startDate: Date | undefined;
            endDate: Date | undefined;
            price: number;
            kind: any;
        } | null;
        next: {
            plan: import("../payments/schemas/subscription.schema").SubscriptionPlan;
            billingCycle: import("../payments/schemas/subscription.schema").BillingCycle;
            startDate: Date | undefined;
            endDate: Date | undefined;
        } | null;
        usage: {
            listings: {
                used: number;
                limit: number;
            };
            boosts: {
                used: number;
                limit: number;
                welcomeLeft: boolean;
            };
            coHosts: {
                used: number;
                limit: number;
            };
            scheduledMessages: {
                used: number;
                limit: number;
            };
            aiWriter: {
                used: any;
                limit: number;
                period: "month" | "lifetime";
            };
            smartPricing: {
                limit: number;
            };
        };
        changes: Record<string, Record<string, PlanChange | {
            error: string;
        }>>;
        offers: {
            trial: {
                eligible: boolean;
                days: number;
                plans: HostPlanName[];
            };
            founding: {
                eligible: boolean;
                spotsLeft: number;
                reason?: "claimed" | "full" | "no_listing" | "on_plan";
                days: number;
            };
            referral: {
                code: string;
                rewards: any;
                maxRewards: number;
                days: number;
                enteredCode: boolean;
                canEnterCode: boolean;
            };
        };
        dedicatedContact: string | null;
    }>;
    syncBadge(userId: string): Promise<void>;
    refreshSuperhosts(): Promise<void>;
    runPlanLifecycle(): Promise<void>;
    private notify;
    isPaidLike(kind?: string): boolean;
}
