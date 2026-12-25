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
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriceSuggestionsService = exports.MIN_COMPARABLES = void 0;
exports.suggestFromComparables = suggestFromComparables;
const common_1 = require("@nestjs/common");
const host_plans_service_1 = require("../host-plans/host-plans.service");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const co_hosts_service_1 = require("../co-hosts/co-hosts.service");
const subscriptions_service_1 = require("../payments/services/subscriptions.service");
const property_schema_1 = require("../properties/schemas/property.schema");
const room_schema_1 = require("../rooms/schemas/room.schema");
const user_schema_1 = require("../users/schemas/user.schema");
exports.MIN_COMPARABLES = 5;
const MIN_WEEKEND_SAMPLES = 3;
const ROUND_TO = 500;
const SAMPLE_LIMIT = 500;
const roundPrice = (n) => Math.max(ROUND_TO, Math.round(n / ROUND_TO) * ROUND_TO);
function percentile(sorted, position) {
    const index = (sorted.length - 1) * position;
    const below = Math.floor(index);
    const above = Math.ceil(index);
    return sorted[below] + (sorted[above] - sorted[below]) * (index - below);
}
function suggestFromComparables(comparables) {
    const prices = comparables.map((c) => c.price).sort((a, b) => a - b);
    const suggestedPrice = roundPrice(percentile(prices, 0.5));
    const uplifts = comparables
        .filter((c) => Number(c.weekendPrice) > c.price)
        .map((c) => Number(c.weekendPrice) / c.price)
        .sort((a, b) => a - b);
    return {
        suggestedPrice,
        low: roundPrice(percentile(prices, 0.25)),
        high: roundPrice(percentile(prices, 0.75)),
        suggestedWeekendPrice: uplifts.length >= MIN_WEEKEND_SAMPLES ? roundPrice(suggestedPrice * percentile(uplifts, 0.5)) : null,
    };
}
let PriceSuggestionsService = class PriceSuggestionsService {
    propertyModel;
    roomModel;
    subscriptions;
    coHosts;
    hostPlans;
    constructor(propertyModel, roomModel, subscriptions, coHosts, hostPlans) {
        this.propertyModel = propertyModel;
        this.roomModel = roomModel;
        this.subscriptions = subscriptions;
        this.coHosts = coHosts;
        this.hostPlans = hostPlans;
    }
    async forListing(user, propertyId) {
        if (!(0, mongoose_2.isValidObjectId)(propertyId))
            throw new common_1.NotFoundException('Listing not found');
        const property = await this.propertyModel
            .findById(propertyId)
            .select('ownerId agentId price city type bedrooms currency')
            .lean();
        if (!property)
            throw new common_1.NotFoundException('Listing not found');
        const uid = String(user._id ?? user.id);
        const manages = String(property.ownerId) === uid || String(property.agentId ?? '') === uid
            || user.role === user_schema_1.UserRole.ADMIN || (await this.coHosts.isActive(uid, propertyId));
        if (!manages)
            throw new common_1.ForbiddenException('You can only see suggestions for listings you manage');
        if (user.role !== user_schema_1.UserRole.ADMIN) {
            if (this.hostPlans) {
                const sp = await this.hostPlans.smartPricingFor(String(property.ownerId), propertyId);
                if (!sp.allowed)
                    return { available: false, reason: 'plan', limit: sp.limit, plan: sp.plan };
            }
            else {
                const plan = await this.subscriptions.getUserSubscription(String(property.ownerId));
                if (!plan?.features?.smartPricing)
                    return { available: false, reason: 'plan' };
            }
        }
        if (await this.roomModel.exists({ propertyId: new mongoose_2.Types.ObjectId(propertyId) })) {
            return { available: false, reason: 'rooms' };
        }
        const similar = await this.comparables(property, true);
        const scope = similar.length >= exports.MIN_COMPARABLES ? 'similar' : 'city';
        const pool = scope === 'similar' ? similar : await this.comparables(property, false);
        if (pool.length < exports.MIN_COMPARABLES) {
            return { available: false, reason: 'not_enough_data', comparableCount: pool.length };
        }
        return {
            available: true,
            scope,
            city: property.city,
            comparableCount: pool.length,
            currentPrice: property.price ?? 0,
            ...suggestFromComparables(pool),
        };
    }
    async comparables(property, sameType) {
        const filter = {
            _id: { $ne: property._id },
            listingType: property_schema_1.ListingType.SHORT_TERM,
            approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
            isActive: true,
            city: new RegExp(`^${String(property.city ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
            price: { $gt: 0 },
            currency: { $in: [property.currency ?? 'XAF', null] },
        };
        if (sameType)
            filter.type = property.type;
        if (typeof property.bedrooms === 'number') {
            filter.bedrooms = { $gte: property.bedrooms - 1, $lte: property.bedrooms + 1 };
        }
        return this.propertyModel.find(filter).select('price weekendPrice').limit(SAMPLE_LIMIT).lean();
    }
};
exports.PriceSuggestionsService = PriceSuggestionsService;
exports.PriceSuggestionsService = PriceSuggestionsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(1, (0, mongoose_1.InjectModel)(room_schema_1.Room.name)),
    __param(4, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, subscriptions_service_1.SubscriptionsService,
        co_hosts_service_1.CoHostsService,
        host_plans_service_1.HostPlansService])
], PriceSuggestionsService);
//# sourceMappingURL=price-suggestions.service.js.map