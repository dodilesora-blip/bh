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
var ListingNudgeScheduler_1;
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ListingNudgeScheduler = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const user_schema_1 = require("../users/schemas/user.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const push_notifications_service_1 = require("./push-notifications.service");
const push_image_1 = require("./push-image");
const VIEW_WINDOW_MS = 3 * 24 * 3600_000;
const VIEW_MIN_AGE_MS = 2 * 3600_000;
const DEMAND_WINDOW_MS = 14 * 24 * 3600_000;
const BATCH = 500;
const ACTIVE = [booking_schema_1.BookingStatus.PENDING, booking_schema_1.BookingStatus.CONFIRMED, booking_schema_1.BookingStatus.COMPLETED];
const TEXT = {
    en: {
        hotTitle: (c) => `Homes in ${c} are going fast!`,
        hotBody: (t) => `Book ${t} before someone else does.`,
        softTitle: (c) => `Still thinking about ${c}?`,
        softBody: (t) => `Take another look at ${t}.`,
    },
    fr: {
        hotTitle: (c) => `Les logements à ${c} partent vite !`,
        hotBody: (t) => `Réservez ${t} avant quelqu’un d’autre.`,
        softTitle: (c) => `Vous pensez toujours à ${c} ?`,
        softBody: (t) => `Jetez un nouvel œil à ${t}.`,
    },
};
let ListingNudgeScheduler = ListingNudgeScheduler_1 = class ListingNudgeScheduler {
    userModel;
    propertyModel;
    bookingModel;
    push;
    logger = new common_1.Logger(ListingNudgeScheduler_1.name);
    running = false;
    constructor(userModel, propertyModel, bookingModel, push) {
        this.userModel = userModel;
        this.propertyModel = propertyModel;
        this.bookingModel = bookingModel;
        this.push = push;
    }
    async run() {
        if ((process.env.LISTING_NUDGES ?? '').toLowerCase() === 'off')
            return;
        if (this.running)
            return;
        this.running = true;
        try {
            const sent = await this.sendBatch();
            if (sent)
                this.logger.log(`Listing reminders sent: ${sent}`);
        }
        catch (err) {
            this.logger.error(`Listing reminders failed: ${err?.message}`);
        }
        finally {
            this.running = false;
        }
    }
    async sendBatch(now = new Date()) {
        const everyDays = Math.max(1, Number(process.env.NUDGE_EVERY_DAYS) || 7);
        const cityMin = Math.max(1, Number(process.env.NUDGE_CITY_MIN) || 3);
        const viewFrom = new Date(now.getTime() - VIEW_WINDOW_MS);
        const viewTo = new Date(now.getTime() - VIEW_MIN_AGE_MS);
        const lastNudgeBefore = new Date(now.getTime() - everyDays * 24 * 3600_000);
        const users = await this.userModel
            .find({
            isActive: { $ne: false },
            pushNotifications: { $ne: false },
            'notificationPrefs.offers': { $ne: false },
            'pushTokens.0': { $exists: true },
            recentlyViewed: { $elemMatch: { viewedAt: { $gte: viewFrom, $lte: viewTo } } },
            $or: [{ lastListingNudgeAt: { $exists: false } }, { lastListingNudgeAt: { $lte: lastNudgeBefore } }],
        })
            .select('_id recentlyViewed appLanguage')
            .limit(BATCH)
            .lean()
            .exec();
        if (!users.length)
            return 0;
        const cityDemand = await this.bookingsPerCity(new Date(now.getTime() - DEMAND_WINDOW_MS), cityMin);
        let sent = 0;
        for (const u of users) {
            try {
                if (await this.nudgeOne(u, now, viewFrom, viewTo, lastNudgeBefore, cityDemand, cityMin))
                    sent++;
            }
            catch (err) {
                this.logger.warn(`Listing reminder for ${u._id} failed: ${err?.message}`);
            }
        }
        return sent;
    }
    async nudgeOne(u, now, viewFrom, viewTo, lastNudgeBefore, cityDemand, cityMin) {
        const userId = new mongoose_2.Types.ObjectId(String(u._id));
        const recentBooking = await this.bookingModel
            .exists({ guestId: userId, status: { $in: ACTIVE }, createdAt: { $gte: new Date(now.getTime() - 3 * 24 * 3600_000) } });
        if (recentBooking)
            return false;
        const viewedIds = (u.recentlyViewed ?? [])
            .filter((v) => v?.propertyId && v.viewedAt && new Date(v.viewedAt) >= viewFrom && new Date(v.viewedAt) <= viewTo)
            .sort((a, b) => new Date(b.viewedAt).getTime() - new Date(a.viewedAt).getTime())
            .map((v) => v.propertyId)
            .slice(0, 10);
        if (!viewedIds.length)
            return false;
        const props = await this.propertyModel
            .find({
            _id: { $in: viewedIds },
            isActive: true,
            approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
            listingType: property_schema_1.ListingType.SHORT_TERM,
            ownerId: { $ne: userId },
        })
            .select('_id title city images')
            .lean()
            .exec();
        if (!props.length)
            return false;
        const booked = await this.bookingModel
            .find({
            guestId: userId,
            propertyId: { $in: props.map((p) => p._id) },
            status: { $in: [booking_schema_1.BookingStatus.PENDING, booking_schema_1.BookingStatus.CONFIRMED] },
            checkOut: { $gte: now },
        })
            .select('propertyId')
            .lean()
            .exec();
        const bookedSet = new Set(booked.map((b) => String(b.propertyId)));
        const byId = new Map(props.map((p) => [String(p._id), p]));
        const pick = viewedIds
            .map((id) => byId.get(String(id)))
            .find((p) => p && !bookedSet.has(String(p._id)) && (0, push_image_1.listingCoverUrl)(p.images) && p.title && p.city);
        if (!pick)
            return false;
        const claimed = await this.userModel.updateOne({
            _id: userId,
            $or: [
                { lastListingNudgeAt: { $exists: false } },
                { lastListingNudgeAt: { $lte: lastNudgeBefore } },
            ],
        }, { $set: { lastListingNudgeAt: now } });
        if (!claimed.modifiedCount)
            return false;
        const lang = u.appLanguage === 'en' ? 'en' : 'fr';
        const city = String(pick.city).trim();
        const title = String(pick.title).trim().slice(0, 60);
        const hot = (cityDemand.get(city.toLowerCase()) ?? 0) >= cityMin;
        const txt = TEXT[lang];
        await this.push.sendToUser(String(userId), {
            title: hot ? txt.hotTitle(city) : txt.softTitle(city),
            body: hot ? txt.hotBody(title) : txt.softBody(title),
            image: (0, push_image_1.listingCoverUrl)(pick.images),
            data: {
                route: `/property/${pick._id}`,
                type: 'listing_reminder',
                propertyId: String(pick._id),
            },
        });
        return true;
    }
    async bookingsPerCity(from, cityMin) {
        const perProperty = await this.bookingModel.aggregate([
            { $match: { createdAt: { $gte: from }, status: { $in: ACTIVE } } },
            { $group: { _id: '$propertyId', n: { $sum: 1 } } },
        ]);
        const map = new Map();
        if (!perProperty.length)
            return map;
        const cities = await this.propertyModel
            .find({ _id: { $in: perProperty.map((p) => p._id) } })
            .select('city')
            .lean()
            .exec();
        const cityOf = new Map(cities.map((c) => [String(c._id), String(c.city ?? '').trim().toLowerCase()]));
        for (const p of perProperty) {
            const c = cityOf.get(String(p._id));
            if (c)
                map.set(c, (map.get(c) ?? 0) + p.n);
        }
        this.logger.debug(`Cities with ≥${cityMin} recent bookings: ${[...map].filter(([, n]) => n >= cityMin).length}`);
        return map;
    }
};
exports.ListingNudgeScheduler = ListingNudgeScheduler;
__decorate([
    (0, schedule_1.Cron)('0 18 * * *', { name: 'listing-nudges', timeZone: 'Africa/Douala' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ListingNudgeScheduler.prototype, "run", null);
exports.ListingNudgeScheduler = ListingNudgeScheduler = ListingNudgeScheduler_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(2, (0, mongoose_1.InjectModel)(booking_schema_1.Booking.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, push_notifications_service_1.PushNotificationsService])
], ListingNudgeScheduler);
//# sourceMappingURL=listing-nudge.scheduler.js.map