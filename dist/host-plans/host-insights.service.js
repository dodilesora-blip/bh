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
var HostInsightsService_1;
var _a, _b, _c, _d;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HostInsightsService = exports.ListingViewDaySchema = exports.ListingViewDay = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("@nestjs/mongoose");
const mongoose_3 = require("mongoose");
const property_schema_1 = require("../properties/schemas/property.schema");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const host_plans_service_1 = require("./host-plans.service");
let ListingViewDay = class ListingViewDay {
    propertyId;
    day;
    n;
};
exports.ListingViewDay = ListingViewDay;
__decorate([
    (0, mongoose_2.Prop)({ type: mongoose_3.Types.ObjectId, required: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_3.Types !== "undefined" && mongoose_3.Types.ObjectId) === "function" ? _a : Object)
], ListingViewDay.prototype, "propertyId", void 0);
__decorate([
    (0, mongoose_2.Prop)({ type: String, required: true }),
    __metadata("design:type", String)
], ListingViewDay.prototype, "day", void 0);
__decorate([
    (0, mongoose_2.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], ListingViewDay.prototype, "n", void 0);
exports.ListingViewDay = ListingViewDay = __decorate([
    (0, mongoose_2.Schema)({ collection: 'listing_view_days' })
], ListingViewDay);
exports.ListingViewDaySchema = mongoose_2.SchemaFactory.createForClass(ListingViewDay);
exports.ListingViewDaySchema.index({ propertyId: 1, day: 1 }, { unique: true });
const DAY = 86_400_000;
const HOST_SHARE = 0.9;
const BOOKED = ['confirmed', 'completed'];
const PAID = ['paid', 'partial'];
const dayKey = (d) => d.toISOString().slice(0, 10);
let HostInsightsService = HostInsightsService_1 = class HostInsightsService {
    views;
    properties;
    bookings;
    plans;
    logger = new common_1.Logger(HostInsightsService_1.name);
    constructor(views, properties, bookings, plans) {
        this.views = views;
        this.properties = properties;
        this.bookings = bookings;
        this.plans = plans;
    }
    recordView(propertyId) {
        if (!mongoose_3.Types.ObjectId.isValid(propertyId))
            return;
        this.views
            .updateOne({ propertyId: new mongoose_3.Types.ObjectId(propertyId), day: dayKey(new Date()) }, { $inc: { n: 1 } }, { upsert: true })
            .catch((err) => this.logger.warn(`View not counted: ${err?.message}`));
    }
    earned(b) {
        if (!PAID.includes(b.paymentStatus))
            return 0;
        const owed = b.payout?.amount;
        return Math.round(typeof owed === 'number' ? owed : (b.priceBreakdown?.totalAmount ?? 0) * HOST_SHARE);
    }
    async forHost(hostId) {
        const { plan, tier } = await this.plans.planOf(hostId);
        const hid = new mongoose_3.Types.ObjectId(hostId);
        const now = new Date();
        const since30 = new Date(now.getTime() - 30 * DAY);
        const yearStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
        const listings = await this.properties
            .find({ ownerId: hid })
            .select('title images city viewsCount averageRating reviewCount isActive approvalStatus createdAt')
            .lean();
        const ids = listings.map((l) => l._id);
        const [viewRows, bookingRows] = await Promise.all([
            this.views.aggregate([
                { $match: { propertyId: { $in: ids }, day: { $gte: dayKey(yearStart) } } },
                { $project: { propertyId: 1, n: 1, month: { $substrCP: ['$day', 0, 7] }, recent: { $gte: ['$day', dayKey(since30)] } } },
            ]),
            this.bookings
                .find({ hostId: hid, createdAt: { $gte: yearStart }, status: { $in: [...BOOKED, 'cancelled'] } })
                .select('propertyId status paymentStatus priceBreakdown payout checkIn checkOut nights createdAt')
                .lean(),
        ]);
        const real = bookingRows.filter((b) => BOOKED.includes(b.status));
        const recent = real.filter((b) => new Date(b.createdAt) >= since30);
        const views30 = viewRows.filter((v) => v.recent).reduce((s, v) => s + v.n, 0);
        const active = listings.filter((l) => l.isActive !== false && l.approvalStatus === 'approved');
        let bookedNights = 0;
        for (const b of real) {
            const from = Math.max(new Date(b.checkIn).getTime(), since30.getTime());
            const to = Math.min(new Date(b.checkOut).getTime(), now.getTime());
            if (to > from)
                bookedNights += Math.round((to - from) / DAY);
        }
        const nightsOnline = active.length * 30;
        const rated = listings.filter((l) => (l.averageRating ?? 0) > 0);
        const rating = rated.length ? Math.round((rated.reduce((s, l) => s + l.averageRating, 0) / rated.length) * 100) / 100 : 0;
        const reviews = listings.reduce((s, l) => s + (l.reviewCount ?? 0), 0);
        const basic = {
            views30,
            viewsTotal: listings.reduce((s, l) => s + (l.viewsCount ?? 0), 0),
            bookings30: recent.length,
            earnings30: recent.reduce((s, b) => s + this.earned(b), 0),
            occupancy30: nightsOnline > 0 ? Math.min(100, Math.round((bookedNights / nightsOnline) * 100)) : 0,
            rating,
            reviews,
            listings: listings.length,
            activeListings: active.length,
            upcoming: real.filter((b) => new Date(b.checkIn) > now).length,
        };
        if (tier.insights !== 'full')
            return { plan, level: 'basic', canExport: false, basic };
        const months = [];
        for (let i = 0; i < 12; i++) {
            const d = new Date(yearStart.getFullYear(), yearStart.getMonth() + i, 1);
            months.push({ month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, earnings: 0, bookings: 0, nights: 0, views: 0, cancelled: 0 });
        }
        const byMonth = new Map(months.map((m) => [m.month, m]));
        const monthOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        for (const b of bookingRows) {
            const m = byMonth.get(monthOf(new Date(b.createdAt)));
            if (!m)
                continue;
            if (b.status === 'cancelled') {
                m.cancelled++;
                continue;
            }
            m.bookings++;
            m.nights += b.nights ?? 0;
            m.earnings += this.earned(b);
        }
        for (const v of viewRows) {
            const m = byMonth.get(v.month);
            if (m)
                m.views += v.n;
        }
        const perListing = listings.map((l) => {
            const mine = real.filter((b) => String(b.propertyId) === String(l._id));
            const mine30 = mine.filter((b) => new Date(b.createdAt) >= since30);
            const v30 = viewRows.filter((v) => v.recent && String(v.propertyId) === String(l._id)).reduce((s, v) => s + v.n, 0);
            const img = l.images?.[0];
            return {
                id: String(l._id),
                title: l.title,
                city: l.city,
                image: typeof img === 'string' ? img : img?.url ?? null,
                views30: v30,
                viewsTotal: l.viewsCount ?? 0,
                bookings30: mine30.length,
                bookings12m: mine.length,
                earnings30: mine30.reduce((s, b) => s + this.earned(b), 0),
                earnings12m: mine.reduce((s, b) => s + this.earned(b), 0),
                conversion30: v30 > 0 ? Math.round((mine30.length / v30) * 1000) / 10 : 0,
                rating: l.averageRating ?? 0,
                reviews: l.reviewCount ?? 0,
                online: l.isActive !== false && l.approvalStatus === 'approved',
            };
        }).sort((a, b) => b.earnings12m - a.earnings12m);
        return {
            plan,
            level: 'full',
            canExport: tier.insightsExport,
            basic: { ...basic, conversion30: views30 > 0 ? Math.round((recent.length / views30) * 1000) / 10 : 0 },
            months,
            listings: perListing,
            earnings12m: months.reduce((s, m) => s + m.earnings, 0),
        };
    }
};
exports.HostInsightsService = HostInsightsService;
exports.HostInsightsService = HostInsightsService = HostInsightsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(ListingViewDay.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(2, (0, mongoose_1.InjectModel)(booking_schema_1.Booking.name)),
    __metadata("design:paramtypes", [typeof (_b = typeof mongoose_3.Model !== "undefined" && mongoose_3.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_3.Model !== "undefined" && mongoose_3.Model) === "function" ? _c : Object, typeof (_d = typeof mongoose_3.Model !== "undefined" && mongoose_3.Model) === "function" ? _d : Object, host_plans_service_1.HostPlansService])
], HostInsightsService);
//# sourceMappingURL=host-insights.service.js.map