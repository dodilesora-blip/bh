"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.within = exports.REFERRAL_MAX_REWARDS = exports.REFERRAL_DAYS = exports.REFERRAL_PLAN = exports.FOUNDING_SPOTS = exports.FOUNDING_DAYS = exports.FOUNDING_PLAN = exports.TRIAL_PLANS = exports.TRIAL_DAYS = exports.tierOf = exports.isHostPlanName = exports.HOST_PLAN_ORDER = exports.HOST_TIERS = void 0;
exports.HOST_TIERS = {
    host_free: {
        maxListings: 5, boostsPerMonth: 0, welcomeBoost: true, maxScheduledMessages: 2, maxCoHosts: 1,
        insights: 'basic', insightsExport: false, promoCodes: false, smartPricingListings: 1,
        aiWriterLimit: 3, aiWriterPeriod: 'lifetime', support: 'standard', payoutHoldHours: 24, badge: null,
    },
    host_starter: {
        maxListings: 12, boostsPerMonth: 2, welcomeBoost: false, maxScheduledMessages: 5, maxCoHosts: 2,
        insights: 'basic', insightsExport: false, promoCodes: true, smartPricingListings: 1,
        aiWriterLimit: 10, aiWriterPeriod: 'month', support: 'standard', payoutHoldHours: 24, badge: null,
    },
    host_growth: {
        maxListings: 30, boostsPerMonth: 4, welcomeBoost: false, maxScheduledMessages: -1, maxCoHosts: 5,
        insights: 'full', insightsExport: false, promoCodes: true, smartPricingListings: 3,
        aiWriterLimit: -1, aiWriterPeriod: 'month', support: 'priority', payoutHoldHours: 24, badge: null,
    },
    host_pro: {
        maxListings: 75, boostsPerMonth: 8, welcomeBoost: false, maxScheduledMessages: -1, maxCoHosts: 15,
        insights: 'full', insightsExport: false, promoCodes: true, smartPricingListings: -1,
        aiWriterLimit: -1, aiWriterPeriod: 'month', support: 'priority', payoutHoldHours: 12, badge: 'pro',
    },
    host_elite: {
        maxListings: -1, boostsPerMonth: -1, welcomeBoost: false, maxScheduledMessages: -1, maxCoHosts: -1,
        insights: 'full', insightsExport: true, promoCodes: true, smartPricingListings: -1,
        aiWriterLimit: -1, aiWriterPeriod: 'month', support: 'dedicated', payoutHoldHours: 12, badge: 'elite',
    },
};
exports.HOST_PLAN_ORDER = ['host_free', 'host_starter', 'host_growth', 'host_pro', 'host_elite'];
const isHostPlanName = (v) => typeof v === 'string' && v in exports.HOST_TIERS;
exports.isHostPlanName = isHostPlanName;
const tierOf = (plan) => exports.HOST_TIERS[(0, exports.isHostPlanName)(plan) ? plan : 'host_free'];
exports.tierOf = tierOf;
exports.TRIAL_DAYS = 30;
exports.TRIAL_PLANS = ['host_starter', 'host_growth'];
exports.FOUNDING_PLAN = 'host_growth';
exports.FOUNDING_DAYS = 182;
exports.FOUNDING_SPOTS = 500;
exports.REFERRAL_PLAN = 'host_starter';
exports.REFERRAL_DAYS = 30;
exports.REFERRAL_MAX_REWARDS = 12;
const within = (limit, used) => limit === -1 || used < limit;
exports.within = within;
//# sourceMappingURL=host-plan-tiers.js.map