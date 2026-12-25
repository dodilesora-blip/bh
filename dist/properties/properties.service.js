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
var PropertiesService_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PropertiesService = void 0;
exports.listingKindQuery = listingKindQuery;
const common_1 = require("@nestjs/common");
const host_plans_service_1 = require("../host-plans/host-plans.service");
const host_insights_service_1 = require("../host-plans/host-insights.service");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const axios_1 = require("axios");
const crypto_1 = require("crypto");
const geo_util_1 = require("../common/geo.util");
const ical_util_1 = require("../common/ical.util");
const MAX_EXTERNAL_CALENDARS = 5;
const cloudinary_1 = require("../utils/cloudinary");
const watermark_service_1 = require("../watermark/watermark.service");
const co_hosts_service_1 = require("../co-hosts/co-hosts.service");
const flexible_dates_util_1 = require("./flexible-dates.util");
const property_schema_1 = require("./schemas/property.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const team_areas_1 = require("../auth/team-areas");
const boosted_first_1 = require("./boosted-first");
const history_service_1 = require("../history/history.service");
const history_schema_1 = require("../history/schemas/history.schema");
const user_interactions_service_1 = require("../user-interactions/user-interactions.service");
const user_interaction_schema_1 = require("../user-interactions/schemas/user-interaction.schema");
const regex_util_1 = require("../common/regex.util");
const city_util_1 = require("../common/city.util");
const nearby_service_1 = require("../geocoding/nearby.service");
const calendar_hold_1 = require("../bookings/calendar-hold");
const event_hall_1 = require("./event-hall");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
function listingKindQuery(kind) {
    return {
        ...(Object.values(property_schema_1.ListingType).includes(kind.listingType) ? { listingType: kind.listingType } : {}),
        ...(Object.values(property_schema_1.PropertyType).includes(kind.propertyType) ? { type: kind.propertyType } : {}),
        ...(kind.isStudentFriendly ? { isStudentFriendly: true } : {}),
    };
}
const SALE_GONE = 'Homes for sale are no longer listed on HoroHouse. You can list it to rent instead.';
let PropertiesService = PropertiesService_1 = class PropertiesService {
    propertyModel;
    userModel;
    historyService;
    userInteractionsService;
    watermarkService;
    coHosts;
    hostPlans;
    hostInsights;
    nearby;
    notifications;
    logger = new common_1.Logger(PropertiesService_1.name);
    cache = new Map();
    CACHE_TTL_MS = 60_000;
    POPULAR_CITIES_TTL_MS = 5 * 60_000;
    FEATURED_TTL_MS = 2 * 60_000;
    constructor(propertyModel, userModel, historyService, userInteractionsService, watermarkService, coHosts, hostPlans, hostInsights, nearby, notifications) {
        this.propertyModel = propertyModel;
        this.userModel = userModel;
        this.historyService = historyService;
        this.userInteractionsService = userInteractionsService;
        this.watermarkService = watermarkService;
        this.coHosts = coHosts;
        this.hostPlans = hostPlans;
        this.hostInsights = hostInsights;
        this.nearby = nearby;
        this.notifications = notifications;
    }
    async notifyReviewDecision(listing, approved, reason) {
        if (!this.notifications || !listing)
            return;
        const id = String(listing._id ?? '');
        const title = String(listing.title ?? '').trim() || 'Your listing';
        const people = [listing.ownerId, listing.agentId]
            .map((p) => String(p?._id ?? p ?? ''))
            .filter((p, i, all) => mongoose_2.Types.ObjectId.isValid(p) && all.indexOf(p) === i);
        const why = reason?.trim();
        const en = approved
            ? { title: 'Your listing is live', message: `"${title}" was approved. Guests can now find it.` }
            : {
                title: 'Your listing wasn’t approved',
                message: `"${title}" needs changes${why ? `: ${why}` : '.'} Edit it and we’ll check it again.`,
            };
        const fr = approved
            ? { title: 'Votre annonce est en ligne', message: `« ${title} » a été approuvée. Les voyageurs peuvent maintenant la trouver.` }
            : {
                title: 'Votre annonce n’a pas été approuvée',
                message: `« ${title} » doit être modifiée${why ? ` : ${why}` : '.'} Modifiez-la et nous la vérifierons à nouveau.`,
            };
        await Promise.all(people.map((userId) => this.notifications.create({
            userId,
            type: notification_schema_1.NotificationType.PROPERTY_UPDATE,
            ...en,
            link: `/property/${id}`,
            metadata: { propertyId: id, kind: approved ? 'listing_approved' : 'listing_rejected', ...(why ? { reason: why } : {}) },
        }, fr).catch((e) => this.logger.error(`Listing ${id}: review notice to ${userId} failed: ${e?.message}`))));
    }
    async getNearby(id) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Property not found');
        const p = await this.propertyModel.findById(id).select('+nearbyPlaces latitude longitude location isActive').lean().exec();
        if (!p)
            throw new common_1.NotFoundException('Property not found');
        const lat = Number(p.latitude ?? p.location?.coordinates?.[1]);
        const lon = Number(p.longitude ?? p.location?.coordinates?.[0]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0))
            return { radius: nearby_service_1.NEARBY_RADIUS, places: [] };
        const cached = p.nearbyPlaces;
        const fresh = cached?.fetchedAt && Date.now() - new Date(cached.fetchedAt).getTime() < 30 * 24 * 60 * 60 * 1000;
        const samePlace = cached && Math.abs(cached.lat - lat) < 0.0005 && Math.abs(cached.lon - lon) < 0.0005;
        if (fresh && samePlace)
            return { radius: nearby_service_1.NEARBY_RADIUS, places: cached.places ?? [] };
        if (!this.nearby)
            return { radius: nearby_service_1.NEARBY_RADIUS, places: cached?.places ?? [] };
        try {
            const places = await this.nearby.around(lat, lon);
            await this.propertyModel.updateOne({ _id: id }, { $set: { nearbyPlaces: { fetchedAt: new Date(), lat, lon, places } } }).exec();
            return { radius: nearby_service_1.NEARBY_RADIUS, places };
        }
        catch (err) {
            if (cached?.places?.length && samePlace)
                return { radius: nearby_service_1.NEARBY_RADIUS, places: cached.places };
            throw err;
        }
    }
    async onModuleInit() {
        await this.ensureIndexes();
        await this.hideSaleListings();
    }
    async hideSaleListings() {
        try {
            const res = await this.propertyModel
                .updateMany({ listingType: property_schema_1.ListingType.SALE, isActive: true }, { $set: { isActive: false } })
                .exec();
            if (res.modifiedCount > 0) {
                this.cacheInvalidate('featured_');
                this.cacheInvalidate('recent_');
                this.logger.log(`Selling removed: ${res.modifiedCount} listing(s) for sale switched off`);
            }
        }
        catch (e) {
            this.logger.error(`Could not switch off listings for sale: ${e?.message}`);
        }
    }
    async ensureIndexes() {
        try {
            const col = this.propertyModel.collection;
            await Promise.all([
                col.createIndex({ location: '2dsphere' }),
                col.createIndex({ title: 'text', description: 'text', city: 'text', neighborhood: 'text', keywords: 'text' }),
                col.createIndex({ isActive: 1, approvalStatus: 1, availability: 1, createdAt: -1 }, { background: true }),
                col.createIndex({ ownerId: 1, createdAt: -1 }, { background: true }),
                col.createIndex({ city: 1, isActive: 1, price: 1 }, { background: true }),
                col.createIndex({ listingType: 1, isActive: 1, approvalStatus: 1, availability: 1, createdAt: -1 }, { background: true }),
                col.createIndex({ viewsCount: -1, isActive: 1 }, { background: true }),
                col.createIndex({ isFeatured: 1, isActive: 1, createdAt: -1 }, { background: true }),
                col.createIndex({ slug: 1 }, { unique: true, sparse: true, background: true }),
            ]);
            this.logger.log('✅ Property indexes ensured');
        }
        catch (err) {
            this.logger.error('Failed to ensure property indexes:', err);
        }
    }
    cacheGet(key) {
        const entry = this.cache.get(key);
        if (!entry)
            return null;
        if (Date.now() > entry.expiresAt) {
            this.cache.delete(key);
            return null;
        }
        return entry.data;
    }
    cacheSet(key, data, ttlMs = this.CACHE_TTL_MS) {
        this.cache.set(key, { data, expiresAt: Date.now() + ttlMs });
    }
    cacheInvalidate(pattern) {
        for (const key of this.cache.keys()) {
            if (key.startsWith(pattern))
                this.cache.delete(key);
        }
    }
    async create(createPropertyDto, user) {
        try {
            const { latitude, longitude, onBehalfOf, ...restDto } = createPropertyDto;
            if (latitude !== undefined && longitude !== undefined) {
                if (!this.isValidCoordinate(latitude, longitude)) {
                    throw new common_1.BadRequestException('Invalid coordinates provided');
                }
                this.assertListingLocation(latitude, longitude);
            }
            const locationData = latitude !== undefined && longitude !== undefined
                ? {
                    location: {
                        type: 'Point',
                        coordinates: [Number(longitude), Number(latitude)],
                    },
                }
                : {};
            const isAdmin = user.role === user_schema_1.UserRole.ADMIN;
            if (createPropertyDto.listingType === property_schema_1.ListingType.SALE) {
                throw new common_1.BadRequestException(SALE_GONE);
            }
            if (createPropertyDto.listingType === property_schema_1.ListingType.EVENT_HALL) {
                const hall = (0, event_hall_1.cleanEventHall)(createPropertyDto.eventHall);
                restDto.eventHall = hall;
                restDto.price = (0, event_hall_1.hallFromPrice)(hall);
                restDto.type = property_schema_1.PropertyType.EVENT_HALL;
                createPropertyDto.pricingUnit = property_schema_1.PricingUnit.DAILY;
            }
            else {
                delete restDto.eventHall;
            }
            if (createPropertyDto.listingType === property_schema_1.ListingType.SHORT_TERM) {
                this.validateShortTermFields(createPropertyDto);
            }
            let owner = { _id: user._id, role: user.role };
            const forHost = isAdmin && !!onBehalfOf;
            if (forHost) {
                const host = await this.userModel.findById(onBehalfOf).select('_id role isActive').lean().exec();
                if (!host || host.isActive === false)
                    throw new common_1.BadRequestException('Host account not found');
                if (![user_schema_1.UserRole.HOST, user_schema_1.UserRole.AGENT, user_schema_1.UserRole.LANDLORD].includes(host.role)) {
                    throw new common_1.BadRequestException('This account is not a host, landlord or agent account');
                }
                owner = { _id: host._id, role: host.role };
            }
            const property = new this.propertyModel({
                ...restDto,
                ...locationData,
                latitude,
                longitude,
                ownerId: owner._id,
                agentId: owner.role === user_schema_1.UserRole.AGENT ? owner._id : undefined,
                slug: this.generateSlug(createPropertyDto.title),
                keywords: this.generateKeywords(createPropertyDto),
                approvalStatus: isAdmin ? property_schema_1.ApprovalStatus.APPROVED : property_schema_1.ApprovalStatus.PENDING,
                isActive: isAdmin && !forHost,
                ...(forHost && { publishedBy: user._id, awaitingHostConfirmation: true }),
                pricingUnit: createPropertyDto.pricingUnit ?? property_schema_1.PricingUnit.NIGHTLY,
                minNights: createPropertyDto.minNights ?? 1,
                maxNights: createPropertyDto.maxNights ?? 365,
                cleaningFee: createPropertyDto.cleaningFee ?? 0,
                serviceFee: createPropertyDto.serviceFee ?? 0,
                city: (0, city_util_1.townOf)(createPropertyDto),
                country: geo_util_1.LISTING_COUNTRY,
                shortTermAmenities: createPropertyDto.shortTermAmenities ?? {},
                houseRules: createPropertyDto.houseRules ?? {},
                isInstantBookable: createPropertyDto.isInstantBookable ?? false,
                cancellationPolicy: createPropertyDto.cancellationPolicy ?? property_schema_1.CancellationPolicy.FLEXIBLE,
                advanceNoticeDays: createPropertyDto.advanceNoticeDays ?? 0,
                bookingWindowDays: createPropertyDto.bookingWindowDays ?? 365,
                originalPrice: createPropertyDto.originalPrice ?? null,
                customDiscountNights: createPropertyDto.customDiscountNights ?? null,
                customDiscountPercent: createPropertyDto.customDiscountPercent ?? null,
                unavailableDates: [],
            });
            const savedProperty = await property.save();
            this.cacheInvalidate('popular_cities');
            this.cacheInvalidate('recent_');
            this.cacheInvalidate('featured_');
            this.logger.log(`Property created: ${savedProperty._id} by user ${user._id} (approvalStatus: ${savedProperty.approvalStatus})`);
            if (savedProperty.approvalStatus === property_schema_1.ApprovalStatus.PENDING) {
                const kinds = { short_term: 'short stay', rent: 'to rent', sale: 'for sale' };
                const kind = kinds[String(createPropertyDto.listingType)] ?? '';
                const city = String(createPropertyDto.city ?? '').trim();
                const where = [kind, city].filter(Boolean).join(', ');
                const by = String(user.name ?? '').trim();
                const title = String(createPropertyDto.title ?? '').trim() || 'A listing';
                void this.notifications
                    ?.notifyAdmins({
                    title: 'New listing waiting for approval',
                    message: `"${title}"${where ? ` (${where})` : ''}${by ? ` by ${by}` : ''} is waiting for approval.`,
                    link: '/admin/properties?filter=pending',
                    metadata: { kind: 'listing_submitted', propertyId: String(savedProperty._id) },
                })
                    .catch((e) => this.logger.error(`Listing ${savedProperty._id}: new-listing alert failed: ${e?.message}`));
            }
            return savedProperty;
        }
        catch (error) {
            this.logger.error('Error creating property:', error);
            throw error;
        }
    }
    readList(query, at, boosts) {
        const read = (q, skip, limit) => this.propertyModel
            .find(q)
            .select(this.listingProjection())
            .populate('ownerId', 'name profilePicture')
            .populate('agentId', 'name profilePicture agency')
            .sort(at.sort)
            .skip(skip)
            .limit(limit)
            .lean()
            .exec();
        return boosts ? (0, boosted_first_1.boostedFirst)(this.propertyModel, query, at, read) : read(query, at.skip, at.limit);
    }
    async findAll(filters = {}, options = {}, user) {
        try {
            const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc', includeInactive = false, } = options;
            const skip = (page - 1) * limit;
            const query = this.buildBaseListQuery(filters, includeInactive);
            const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
            await this.applyDateFilter(query, filters);
            const [properties, total] = await Promise.all([
                this.readList(query, { sort, skip, limit }, !includeInactive && options.boosts !== false && (0, boosted_first_1.usualOrder)(sortBy, sortOrder)),
                this.propertyModel.countDocuments(query),
            ]);
            await this.attachDateQuotes(properties, filters);
            if (user) {
                this.fireAnalytics(user, filters, total);
            }
            return { properties: properties, total, page, totalPages: Math.ceil(total / limit) };
        }
        catch (error) {
            this.logger.error('Error finding properties:', error);
            throw error;
        }
    }
    async findNearby(latitude, longitude, radiusKm = 5, limit = 10, user, kind = {}) {
        try {
            if (!this.isValidCoordinate(latitude, longitude)) {
                throw new common_1.BadRequestException('Invalid coordinates provided');
            }
            const properties = await this.propertyModel
                .find({
                location: {
                    $near: {
                        $geometry: { type: 'Point', coordinates: [longitude, latitude] },
                        $maxDistance: radiusKm * 1000,
                    },
                },
                isActive: true,
                approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
                availability: property_schema_1.PropertyStatus.ACTIVE,
                ...listingKindQuery(kind),
            })
                .select(this.listingProjection())
                .populate('ownerId', 'name profilePicture')
                .populate('agentId', 'name profilePicture agency')
                .limit(limit)
                .lean()
                .exec();
            if (user) {
                this.historyService
                    .logActivity({
                    userId: user._id,
                    activityType: history_schema_1.ActivityType.SEARCH,
                    searchQuery: `nearby:${latitude},${longitude},${radiusKm}km`,
                    resultsCount: properties.length,
                    userLocation: { type: 'Point', coordinates: [longitude, latitude] },
                })
                    .catch((e) => this.logger.error('History log failed', e));
                this.userInteractionsService
                    .trackInteraction({
                    userId: user._id,
                    interactionType: user_interaction_schema_1.InteractionType.MAP_VIEW,
                    source: user_interaction_schema_1.InteractionSource.MAP,
                    location: { type: 'Point', coordinates: [longitude, latitude] },
                    metadata: { resultsCount: properties.length, radius: radiusKm },
                })
                    .catch((e) => this.logger.error('Interaction track failed', e));
            }
            return properties;
        }
        catch (error) {
            this.logger.error('Error finding nearby properties:', error);
            throw error;
        }
    }
    async findBySlug(slug, user) {
        if (typeof slug !== 'string' || !/^[a-z0-9-]{1,200}$/i.test(slug)) {
            throw new common_1.NotFoundException('Property not found');
        }
        const hit = await this.propertyModel.findOne({ slug: slug.toLowerCase() }).select('_id').lean().exec();
        if (!hit)
            throw new common_1.NotFoundException('Property not found');
        return this.findOne(String(hit._id), user);
    }
    async findOne(id, user) {
        try {
            if (!mongoose_2.Types.ObjectId.isValid(id)) {
                throw new common_1.BadRequestException(`Invalid property ID format: ${id}`);
            }
            const [property] = await Promise.all([
                this.propertyModel
                    .findById(id)
                    .populate('ownerId', 'name email phoneNumber profilePicture')
                    .populate('agentId', 'name email phoneNumber profilePicture agency licenseNumber')
                    .lean()
                    .exec(),
                this.propertyModel.findByIdAndUpdate(id, { $inc: { viewsCount: 1 } }).exec(),
            ]);
            this.hostInsights?.recordView(id);
            if (!property) {
                throw new common_1.NotFoundException('Property not found');
            }
            const isOwner = user && property.ownerId?._id?.toString() === user._id.toString();
            const isAgent = user && property.agentId?._id?.toString() === user._id.toString();
            const isAdmin = user?.role === user_schema_1.UserRole.ADMIN;
            if (!isOwner && !isAgent && !isAdmin) {
                const isVisible = property.isActive === true &&
                    property.approvalStatus === property_schema_1.ApprovalStatus.APPROVED;
                if (!isVisible) {
                    throw new common_1.NotFoundException('Property not found');
                }
            }
            if (!isOwner && !isAgent && !isAdmin) {
                delete property.externalCalendars;
                delete property.icalExportToken;
                delete property.contactPhone;
                delete property.contactWhatsApp;
                delete property.contactEmail;
                for (const who of ['ownerId', 'agentId']) {
                    const person = property[who];
                    if (person && typeof person === 'object') {
                        delete person.email;
                        delete person.phoneNumber;
                    }
                }
            }
            return property;
        }
        catch (error) {
            this.logger.error(`Error finding property ${id}:`, error);
            throw error;
        }
    }
    async update(id, updatePropertyDto, user) {
        try {
            const property = await this.propertyModel
                .findById(id)
                .select('ownerId agentId title description city type price originalPrice listingType images amenities shortTermAmenities houseRules studentDetails awaitingHostConfirmation approvalStatus')
                .lean()
                .exec();
            if (!property)
                throw new common_1.NotFoundException('Property not found');
            const isOwnerOrAgent = property.ownerId.toString() === user._id.toString() ||
                property.agentId?.toString() === user._id.toString();
            if (user.role !== user_schema_1.UserRole.ADMIN && !isOwnerOrAgent) {
                throw new common_1.ForbiddenException('You can only update your own properties');
            }
            delete updatePropertyDto.onBehalfOf;
            if (updatePropertyDto.listingType === property_schema_1.ListingType.SALE) {
                throw new common_1.BadRequestException(SALE_GONE);
            }
            if (property.listingType === property_schema_1.ListingType.SALE && updatePropertyDto.isActive === true) {
                throw new common_1.BadRequestException(SALE_GONE);
            }
            if (updatePropertyDto.eventHall !== undefined) {
                const isHall = (updatePropertyDto.listingType ?? property.listingType) === property_schema_1.ListingType.EVENT_HALL;
                if (!isHall) {
                    delete updatePropertyDto.eventHall;
                }
                else {
                    const hall = (0, event_hall_1.cleanEventHall)(updatePropertyDto.eventHall);
                    updatePropertyDto.eventHall = hall;
                    updatePropertyDto.price = (0, event_hall_1.hallFromPrice)(hall);
                    updatePropertyDto.pricingUnit = property_schema_1.PricingUnit.DAILY;
                    updatePropertyDto.type = property_schema_1.PropertyType.EVENT_HALL;
                }
            }
            const isAdmin = user.role === user_schema_1.UserRole.ADMIN;
            if (!isAdmin) {
                delete updatePropertyDto.isVerified;
                delete updatePropertyDto.isFeatured;
            }
            const resubmit = !isAdmin && property.approvalStatus === property_schema_1.ApprovalStatus.REJECTED;
            if (property.awaitingHostConfirmation && updatePropertyDto.isActive === true) {
                if (!isOwnerOrAgent) {
                    throw new common_1.BadRequestException('This listing is waiting for its host to check it and publish it');
                }
                updatePropertyDto.awaitingHostConfirmation = false;
                updatePropertyDto.hostConfirmedAt = new Date();
            }
            if (updatePropertyDto.latitude !== undefined &&
                updatePropertyDto.longitude !== undefined) {
                if (!this.isValidCoordinate(updatePropertyDto.latitude, updatePropertyDto.longitude)) {
                    throw new common_1.BadRequestException('Invalid coordinates provided');
                }
                this.assertListingLocation(updatePropertyDto.latitude, updatePropertyDto.longitude);
                updatePropertyDto.country = geo_util_1.LISTING_COUNTRY;
                updatePropertyDto.location = {
                    type: 'Point',
                    coordinates: [updatePropertyDto.longitude, updatePropertyDto.latitude],
                };
            }
            if (updatePropertyDto.title || updatePropertyDto.description) {
                updatePropertyDto.keywords = this.generateKeywords({
                    title: updatePropertyDto.title || property.title,
                    description: updatePropertyDto.description || property.description,
                    city: updatePropertyDto.city || property.city,
                    type: updatePropertyDto.type || property.type,
                });
            }
            if (typeof updatePropertyDto.city === 'string') {
                const [lng, lat] = property.location?.coordinates ?? [];
                updatePropertyDto.city = (0, city_util_1.townOf)({
                    city: updatePropertyDto.city,
                    address: updatePropertyDto.address ?? property.address,
                    latitude: updatePropertyDto.latitude ?? lat,
                    longitude: updatePropertyDto.longitude ?? lng,
                });
            }
            if (updatePropertyDto.listingType !== undefined &&
                updatePropertyDto.listingType !== property.listingType &&
                property.listingType === property_schema_1.ListingType.SHORT_TERM) {
                const active = await this.countActiveBookings(id);
                if (active > 0) {
                    throw new common_1.ConflictException(`This listing has ${active} upcoming booking(s). Finish or cancel them before changing the listing type.`);
                }
            }
            if (updatePropertyDto.images !== undefined) {
                const current = new Map((property.images ?? []).map((img) => [String(img.publicId), img]));
                const ordered = [];
                for (const img of updatePropertyDto.images ?? []) {
                    const pid = String(img?.publicId ?? '');
                    const known = current.get(pid);
                    if (!known)
                        throw new common_1.BadRequestException('Unknown photo in the list. Upload new photos instead.');
                    if (!ordered.includes(known))
                        ordered.push(known);
                }
                updatePropertyDto.images = ordered;
            }
            if (updatePropertyDto.originalPrice !== undefined) {
                updatePropertyDto.originalPrice = updatePropertyDto.originalPrice;
            }
            else if (updatePropertyDto.price !== undefined) {
                const currentPrice = Number(property.price);
                const currentOriginalPrice = property.originalPrice ? Number(property.originalPrice) : null;
                const newPrice = Number(updatePropertyDto.price);
                if (newPrice < currentPrice) {
                    updatePropertyDto.originalPrice = currentOriginalPrice || currentPrice;
                }
                else if (currentOriginalPrice && newPrice >= currentOriginalPrice) {
                    updatePropertyDto.originalPrice = null;
                }
            }
            const updatedProperty = await this.propertyModel
                .findByIdAndUpdate(id, resubmit
                ? {
                    $set: { ...this.toMergeSet(updatePropertyDto, property), approvalStatus: property_schema_1.ApprovalStatus.PENDING },
                    $unset: { rejectionReason: '' },
                }
                : { $set: this.toMergeSet(updatePropertyDto, property) }, { new: true })
                .populate('ownerId', 'name email phoneNumber')
                .populate('agentId', 'name email phoneNumber agency')
                .lean()
                .exec();
            if (!updatedProperty)
                throw new common_1.NotFoundException('Property not found after update');
            this.cacheInvalidate(`similar_${id}`);
            this.cacheInvalidate('featured_');
            this.logger.log(`Property updated: ${id} by user ${user._id}${resubmit ? ' (refused listing sent back for review)' : ''}`);
            if (resubmit) {
                const title = String(updatedProperty.title ?? property.title ?? '').trim() || 'A listing';
                const by = String(user.name ?? '').trim();
                void this.notifications
                    ?.notifyAdmins({
                    title: 'Listing sent back for review',
                    message: `"${title}" was refused and has been edited${by ? ` by ${by}` : ''}. It's waiting for approval again.`,
                    link: '/admin/properties?filter=pending',
                    metadata: { kind: 'listing_resubmitted', propertyId: id },
                })
                    .catch((e) => this.logger.error(`Listing ${id}: resubmission alert failed: ${e?.message}`));
            }
            return updatedProperty;
        }
        catch (error) {
            this.logger.error(`Error updating property ${id}:`, error);
            throw error;
        }
    }
    async getAllPropertiesAdmin(filters = {}, options = {}) {
        const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
        const skip = (page - 1) * limit;
        const query = {};
        if (filters.approvalStatus)
            query.approvalStatus = filters.approvalStatus;
        if (filters.propertyType)
            query.type = filters.propertyType;
        if (filters.listingType)
            query.listingType = filters.listingType;
        if (filters.city)
            query.city = (0, regex_util_1.cityRegex)(filters.city);
        if (filters.ownerId)
            query.ownerId = new mongoose_2.Types.ObjectId(filters.ownerId);
        if (filters.search) {
            query.$or = [
                { title: { $regex: (0, regex_util_1.escapeRegex)(filters.search), $options: 'i' } },
                { city: { $regex: (0, regex_util_1.escapeRegex)(filters.search), $options: 'i' } },
                { address: { $regex: (0, regex_util_1.escapeRegex)(filters.search), $options: 'i' } },
            ];
        }
        const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
        const [properties, total] = await Promise.all([
            this.propertyModel
                .find(query)
                .populate('ownerId', 'name email phoneNumber profilePicture role agency')
                .populate('agentId', 'name email profilePicture agency')
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.propertyModel.countDocuments(query),
        ]);
        return { properties: properties, total, page, totalPages: Math.ceil(total / limit) };
    }
    async getAdminMap() {
        const properties = await this.propertyModel
            .find({}, {
            title: 1, type: 1, listingType: 1, city: 1, neighborhood: 1, address: 1, price: 1, pricingUnit: 1,
            location: 1, latitude: 1, longitude: 1, approvalStatus: 1, rejectionReason: 1, isActive: 1,
            isFeatured: 1, isVerified: 1, isStudentFriendly: 1, ownerId: 1, createdAt: 1, images: { $slice: 1 },
        })
            .populate('ownerId', 'name email phoneNumber profilePicture')
            .sort({ createdAt: -1 })
            .limit(10_000)
            .lean()
            .exec();
        return { properties, total: properties.length };
    }
    assertCanReview(property, user) {
        if (!(0, team_areas_1.hasArea)(user, 'listings'))
            throw new common_1.ForbiddenException('You need the "Listings" access for this');
        const mine = [property?.ownerId, property?.agentId].some((x) => x && String(x) === String(user._id));
        if (user.role !== user_schema_1.UserRole.ADMIN && mine)
            throw new common_1.ForbiddenException('Someone else on the team has to decide on your own listing');
    }
    async setBadge(id, badge, user) {
        const on = Object.values(badge)[0];
        if (typeof on !== 'boolean')
            throw new common_1.BadRequestException('Give true or false');
        const property = await this.propertyModel.findById(id).select('ownerId agentId').lean().exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        this.assertCanReview(property, user);
        const updated = await this.propertyModel.findByIdAndUpdate(id, { $set: badge }, { new: true }).lean().exec();
        this.cacheInvalidate('featured_');
        this.cacheInvalidate('recent_');
        this.logger.log(`Property ${id}: ${JSON.stringify(badge)} by ${user._id}`);
        return updated;
    }
    async approveProperty(id, admin) {
        const property = await this.propertyModel.findById(id).select('ownerId agentId').lean().exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        this.assertCanReview(property, admin);
        const updated = await this.propertyModel
            .findByIdAndUpdate(id, { approvalStatus: property_schema_1.ApprovalStatus.APPROVED, isActive: true, $unset: { rejectionReason: '' } }, { new: true })
            .populate('ownerId', 'name email phoneNumber')
            .populate('agentId', 'name email agency')
            .lean()
            .exec();
        this.cacheInvalidate('featured_');
        this.cacheInvalidate('recent_');
        this.logger.log(`Property ${id} approved by admin ${admin._id}`);
        void this.notifyReviewDecision(updated, true);
        const ownerId = updated?.ownerId?._id ?? updated?.ownerId;
        if (ownerId)
            void this.hostPlans?.onListingApproved(String(ownerId));
        return updated;
    }
    async rejectProperty(id, reason, admin) {
        const property = await this.propertyModel.findById(id).select('ownerId agentId').lean().exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        this.assertCanReview(property, admin);
        const updated = await this.propertyModel
            .findByIdAndUpdate(id, {
            approvalStatus: property_schema_1.ApprovalStatus.REJECTED,
            isActive: false,
            ...(reason ? { rejectionReason: reason } : {}),
        }, { new: true })
            .populate('ownerId', 'name email phoneNumber')
            .populate('agentId', 'name email agency')
            .lean()
            .exec();
        this.logger.log(`Property ${id} rejected by admin ${admin._id}. Reason: ${reason ?? 'none'}`);
        void this.notifyReviewDecision(updated, false, reason);
        return updated;
    }
    async remove(id, user) {
        try {
            const property = await this.propertyModel
                .findById(id)
                .select('ownerId')
                .lean()
                .exec();
            if (!property)
                throw new common_1.NotFoundException('Property not found');
            if (user.role !== user_schema_1.UserRole.ADMIN &&
                property.ownerId.toString() !== user._id.toString()) {
                throw new common_1.ForbiddenException('You can only delete your own properties');
            }
            const active = await this.countActiveBookings(id);
            if (active > 0) {
                throw new common_1.ConflictException(`This listing has ${active} upcoming booking(s). Cancel them first — guests get a full refund — then delete the listing.`);
            }
            await this.propertyModel.findByIdAndDelete(id);
            this.cacheInvalidate(`similar_${id}`);
            this.cacheInvalidate('popular_cities');
            this.logger.log(`Property deleted: ${id} by user ${user._id}`);
        }
        catch (error) {
            this.logger.error(`Error deleting property ${id}:`, error);
            throw error;
        }
    }
    async uploadImages(propertyId, files, user) {
        const property = await this.propertyModel.findById(propertyId);
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        this.assertCanManage(property, user);
        const uploads = await Promise.all(files.map(async (file, index) => {
            const watermarkedBuffer = await this.watermarkService.applyWatermark(file.buffer);
            const publicId = `property_${propertyId}_${Date.now()}_${index}`;
            const result = await (0, cloudinary_1.uploadBufferToCloudinary)(watermarkedBuffer, {
                publicId,
                folder: 'horohouse/properties/images',
                resourceType: 'image',
            });
            return { url: result.secure_url, publicId: result.public_id };
        }));
        const updated = await this.propertyModel.findByIdAndUpdate(property._id, { $push: { images: { $each: uploads } } }, { new: true });
        if (!updated)
            throw new common_1.NotFoundException('Property not found');
        return updated;
    }
    async deleteImage(propertyId, imagePublicId, user) {
        const property = await this.propertyModel.findById(propertyId);
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        this.assertCanManage(property, user);
        const wanted = decodeURIComponent(String(imagePublicId ?? ''));
        const updated = await this.propertyModel.findOneAndUpdate({ _id: property._id, 'images.publicId': wanted }, { $pull: { images: { publicId: wanted } } }, { new: true });
        if (!updated)
            throw new common_1.NotFoundException('Photo not found on this listing');
        await (0, cloudinary_1.deleteFromCloudinary)(wanted, 'image').catch((e) => this.logger.warn(`Photo ${wanted} left the listing but not Cloudinary: ${e?.message}`));
        return updated;
    }
    async uploadVideos(propertyId, files, user) {
        const property = await this.propertyModel.findById(propertyId);
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        this.assertCanManage(property, user);
        const uploads = await Promise.all(files.map(async (file, index) => {
            const publicId = `property_${propertyId}_video_${Date.now()}_${index}`;
            const result = await (0, cloudinary_1.uploadBufferToCloudinary)(file.buffer, {
                publicId,
                folder: 'horohouse/properties/videos',
                resourceType: 'video',
                transformation: [{ quality: 'auto' }],
            });
            return { url: result.secure_url, publicId: result.public_id };
        }));
        const updated = await this.propertyModel.findByIdAndUpdate(property._id, { $push: { videos: { $each: uploads } } }, { new: true });
        if (!updated)
            throw new common_1.NotFoundException('Property not found');
        return updated;
    }
    async deleteVideo(propertyId, videoPublicId, user) {
        const property = await this.propertyModel.findById(propertyId);
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        this.assertCanManage(property, user);
        const wanted = decodeURIComponent(String(videoPublicId ?? ''));
        const updated = await this.propertyModel.findOneAndUpdate({ _id: property._id, 'videos.publicId': wanted }, { $pull: { videos: { publicId: wanted } } }, { new: true });
        if (!updated)
            throw new common_1.NotFoundException('Video not found on this listing');
        await (0, cloudinary_1.deleteFromCloudinary)(wanted, 'video').catch((e) => this.logger.warn(`Video ${wanted} left the listing but not Cloudinary: ${e?.message}`));
        return updated;
    }
    async getMostViewed(limit = 10, kind = {}) {
        const byKind = listingKindQuery(kind);
        const key = `most_viewed_${limit}_${JSON.stringify(byKind)}`;
        const cached = this.cacheGet(key);
        if (cached)
            return cached;
        const result = await this.propertyModel
            .find({ isActive: true, approvalStatus: property_schema_1.ApprovalStatus.APPROVED, availability: property_schema_1.PropertyStatus.ACTIVE, ...byKind })
            .select(this.listingProjection())
            .sort({ viewsCount: -1 })
            .limit(limit)
            .populate('ownerId', 'name profilePicture')
            .populate('agentId', 'name profilePicture agency')
            .lean()
            .exec();
        this.cacheSet(key, result, this.CACHE_TTL_MS);
        return result;
    }
    async getRecent(limit = 10) {
        const key = `recent_${limit}`;
        const cached = this.cacheGet(key);
        if (cached)
            return cached;
        const result = await this.propertyModel
            .find({ isActive: true, approvalStatus: property_schema_1.ApprovalStatus.APPROVED, availability: property_schema_1.PropertyStatus.ACTIVE })
            .select(this.listingProjection())
            .sort({ createdAt: -1 })
            .limit(limit)
            .populate('ownerId', 'name profilePicture')
            .populate('agentId', 'name profilePicture agency')
            .lean()
            .exec();
        this.cacheSet(key, result, this.CACHE_TTL_MS);
        return result;
    }
    async getFeatured(limit = 10) {
        const key = `featured_${limit}`;
        const cached = this.cacheGet(key);
        if (cached)
            return cached;
        const query = { isActive: true, isFeatured: true, approvalStatus: property_schema_1.ApprovalStatus.APPROVED, availability: property_schema_1.PropertyStatus.ACTIVE };
        const result = (await this.readList(query, { sort: { createdAt: -1 }, skip: 0, limit }, true));
        this.cacheSet(key, result, this.FEATURED_TTL_MS);
        return result;
    }
    async getPopularCities(limit = 10, listingType) {
        const key = `popular_cities_${limit}_${listingType ?? 'all'}`;
        const cached = this.cacheGet(key);
        if (cached)
            return cached;
        const result = await this.propertyModel.aggregate([
            {
                $match: {
                    isActive: true,
                    approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
                    availability: property_schema_1.PropertyStatus.ACTIVE,
                    ...(listingType && Object.values(property_schema_1.ListingType).includes(listingType) ? { listingType } : {}),
                },
            },
            { $match: { city: { $type: 'string', $ne: '' } } },
            { $group: { _id: { $toLower: { $trim: { input: '$city' } } }, city: { $first: { $trim: { input: '$city' } } }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: limit },
            { $project: { _id: 0, city: 1, count: 1 } },
        ]);
        this.cacheSet(key, result, this.POPULAR_CITIES_TTL_MS);
        return result;
    }
    async getSimilarProperties(propertyId, limit = 6) {
        const cacheKey = `similar_${propertyId}_${limit}`;
        const cached = this.cacheGet(cacheKey);
        if (cached)
            return cached;
        try {
            if (!mongoose_2.Types.ObjectId.isValid(propertyId)) {
                throw new common_1.BadRequestException('Invalid property ID format');
            }
            const property = await this.propertyModel
                .findById(propertyId)
                .select('type city price listingType location')
                .lean()
                .exec();
            if (!property)
                throw new common_1.NotFoundException('Property not found');
            const priceMin = property.price * 0.7;
            const priceMax = property.price * 1.3;
            const baseExclude = {
                _id: { $ne: property._id },
                isActive: true,
                approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
                availability: property_schema_1.PropertyStatus.ACTIVE,
            };
            const cityFilter = property.city
                ? { city: { $regex: new RegExp(`^${property.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } }
                : {};
            const listingFilter = property.listingType ? { listingType: property.listingType } : {};
            const typeFilter = property.type ? { type: property.type } : {};
            const priceFilter = { price: { $gte: priceMin, $lte: priceMax } };
            const populate = [
                { path: 'ownerId', select: 'name profilePicture' },
                { path: 'agentId', select: 'name profilePicture agency' },
            ];
            const loc = property.location?.coordinates;
            const hasValidLocation = Array.isArray(loc) &&
                loc.length === 2 &&
                loc[0] !== 0 &&
                loc[1] !== 0;
            const [geoResults, strictResults, relaxedResults, fallbackResults] = await Promise.all([
                hasValidLocation
                    ? this.propertyModel
                        .find({
                        ...baseExclude,
                        ...cityFilter,
                        ...listingFilter,
                        ...typeFilter,
                        ...priceFilter,
                        location: {
                            $near: {
                                $geometry: { type: 'Point', coordinates: loc },
                                $maxDistance: 10_000,
                            },
                        },
                    })
                        .select(this.listingProjection())
                        .populate(populate)
                        .limit(limit)
                        .lean()
                        .exec()
                        .catch(() => [])
                    : Promise.resolve([]),
                this.propertyModel
                    .find({ ...baseExclude, ...cityFilter, ...listingFilter, ...typeFilter, ...priceFilter })
                    .select(this.listingProjection())
                    .populate(populate)
                    .sort({ createdAt: -1 })
                    .limit(limit)
                    .lean()
                    .exec(),
                this.propertyModel
                    .find({ ...baseExclude, ...cityFilter, ...listingFilter, ...typeFilter })
                    .select(this.listingProjection())
                    .populate(populate)
                    .sort({ createdAt: -1 })
                    .limit(limit)
                    .lean()
                    .exec(),
                this.propertyModel
                    .find({ ...baseExclude, ...cityFilter, ...listingFilter })
                    .select(this.listingProjection())
                    .populate(populate)
                    .sort({ createdAt: -1 })
                    .limit(limit)
                    .lean()
                    .exec(),
            ]);
            const seen = new Set();
            const merged = [];
            for (const batch of [geoResults, strictResults, relaxedResults, fallbackResults]) {
                for (const p of batch) {
                    const idStr = p._id.toString();
                    if (!seen.has(idStr)) {
                        seen.add(idStr);
                        merged.push(p);
                    }
                    if (merged.length >= limit)
                        break;
                }
                if (merged.length >= limit)
                    break;
            }
            const result = merged.slice(0, limit);
            this.cacheSet(cacheKey, result, this.CACHE_TTL_MS);
            return result;
        }
        catch (error) {
            if (error instanceof common_1.NotFoundException || error instanceof common_1.BadRequestException)
                throw error;
            this.logger.error(`Error finding similar properties for ${propertyId}:`, error);
            return [];
        }
    }
    async getUserFavorites(userId, options = {}) {
        try {
            const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
            const skip = (page - 1) * limit;
            const userDoc = await this.userModel.findById(userId).select('favorites').lean().exec();
            if (!userDoc)
                throw new common_1.NotFoundException('User not found');
            const favoriteIds = userDoc.favorites || [];
            const total = favoriteIds.length;
            if (total === 0)
                return { properties: [], total: 0, page, totalPages: 0 };
            const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
            const properties = await this.propertyModel
                .find({ _id: { $in: favoriteIds }, isActive: true, approvalStatus: property_schema_1.ApprovalStatus.APPROVED })
                .select(this.listingProjection())
                .populate('ownerId', 'name profilePicture')
                .populate('agentId', 'name profilePicture agency')
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .lean()
                .exec();
            return {
                properties,
                total,
                page,
                totalPages: Math.ceil(total / limit),
            };
        }
        catch (error) {
            this.logger.error(`Error getting user favorites for ${userId}:`, error);
            throw error;
        }
    }
    async setAutoApproveForHost(userId, enabled) {
        if (!mongoose_2.Types.ObjectId.isValid(userId))
            throw new common_1.BadRequestException('Invalid user ID');
        const userObjectId = new mongoose_2.Types.ObjectId(userId);
        const set = { isInstantBookable: enabled };
        if (!enabled)
            set.instantBookRequiresVerifiedGuest = false;
        const res = await this.propertyModel.updateMany({ $or: [{ ownerId: userObjectId }, { agentId: userObjectId }], listingType: property_schema_1.ListingType.SHORT_TERM }, { $set: set });
        await this.userModel.updateOne({ _id: userObjectId }, { $set: { 'hostProfile.instantBookEnabled': enabled } });
        this.logger.log(`Auto-approve ${enabled ? 'on' : 'off'} for host ${userId} (${res.modifiedCount} listing(s))`);
        return { enabled, updated: res.modifiedCount ?? 0 };
    }
    async getMyProperties(filters = {}, options = {}, userId) {
        try {
            const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc', includeInactive = true } = options;
            const skip = (page - 1) * limit;
            const userObjectId = new mongoose_2.Types.ObjectId(userId);
            const query = {
                $or: [{ ownerId: userObjectId }, { agentId: userObjectId }],
            };
            if (!includeInactive) {
                query.isActive = true;
                query.availability = property_schema_1.PropertyStatus.ACTIVE;
            }
            if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
                query.price = {};
                if (filters.minPrice !== undefined)
                    query.price.$gte = filters.minPrice;
                if (filters.maxPrice !== undefined)
                    query.price.$lte = filters.maxPrice;
            }
            if (filters.propertyType)
                query.type = filters.propertyType;
            if (filters.listingType)
                query.listingType = filters.listingType;
            if (filters.city)
                query.city = (0, regex_util_1.cityRegex)(filters.city);
            if (filters.bedrooms)
                query['amenities.bedrooms'] = { $gte: filters.bedrooms };
            if (filters.bathrooms)
                query['amenities.bathrooms'] = { $gte: filters.bathrooms };
            if (filters.amenities?.length) {
                query.$and = filters.amenities.map((a) => ({ [`amenities.${a}`]: true }));
            }
            const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
            const [properties, total] = await Promise.all([
                this.propertyModel
                    .find(query)
                    .select({ ...this.listingProjection(), rejectionReason: 1, contactPhone: 1, contactWhatsApp: 1, contactEmail: 1 })
                    .populate('ownerId', 'name email phoneNumber profilePicture')
                    .populate('agentId', 'name email phoneNumber profilePicture agency')
                    .sort(sort)
                    .skip(skip)
                    .limit(limit)
                    .lean()
                    .exec(),
                this.propertyModel.countDocuments(query),
            ]);
            return {
                properties: properties,
                total,
                page,
                totalPages: Math.ceil(total / limit),
            };
        }
        catch (error) {
            this.logger.error(`Error getting user properties for ${userId}:`, error);
            throw error;
        }
    }
    async geocodeAddress(address, city, country) {
        try {
            const query = [address, city, country].filter(Boolean).join(', ');
            const response = await axios_1.default.get('https://nominatim.openstreetmap.org/search', {
                params: { q: query, format: 'json', limit: 1 },
                headers: { 'User-Agent': 'HoroHouse-Backend/1.0' },
                timeout: 5000,
            });
            if (response.data?.length > 0) {
                return {
                    latitude: parseFloat(response.data[0].lat),
                    longitude: parseFloat(response.data[0].lon),
                };
            }
            this.logger.warn(`Geocoding returned no results for: ${query}`);
            return null;
        }
        catch (error) {
            this.logger.error('Geocoding failed:', error);
            return null;
        }
    }
    async searchByText(searchText, filters = {}, options = {}, user) {
        try {
            const query = {
                $text: { $search: searchText },
                isActive: true,
                approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
                availability: property_schema_1.PropertyStatus.ACTIVE,
                ...this.buildFilterQuery(filters),
            };
            const { page = 1, limit = 20, sortBy = 'score' } = options;
            const skip = (page - 1) * limit;
            const sort = sortBy === 'score'
                ? { score: { $meta: 'textScore' } }
                : { [sortBy]: options.sortOrder === 'asc' ? 1 : -1 };
            const [properties, total] = await Promise.all([
                this.propertyModel
                    .find(query, { score: { $meta: 'textScore' } })
                    .select(this.listingProjection())
                    .populate('ownerId', 'name profilePicture')
                    .populate('agentId', 'name profilePicture agency')
                    .sort(sort)
                    .skip(skip)
                    .limit(limit)
                    .lean(),
                this.propertyModel.countDocuments(query),
            ]);
            if (user) {
                this.historyService
                    .logActivity({
                    userId: user._id,
                    activityType: history_schema_1.ActivityType.SEARCH,
                    searchQuery: searchText,
                    searchFilters: filters,
                    resultsCount: total,
                })
                    .catch((e) => this.logger.error('History log failed', e));
            }
            return { properties, total, page, totalPages: Math.ceil(total / limit) };
        }
        catch (error) {
            this.logger.error('Text search failed:', error);
            throw error;
        }
    }
    async getShortTermListings(filters = {}, options = {}) {
        const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
        const skip = (page - 1) * limit;
        const query = {
            listingType: property_schema_1.ListingType.SHORT_TERM,
            isActive: true,
            approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
            availability: property_schema_1.PropertyStatus.ACTIVE,
        };
        if (filters.city)
            query.city = (0, regex_util_1.cityRegex)(filters.city);
        if (filters.propertyType)
            query.type = filters.propertyType;
        if (filters.pricingUnit)
            query.pricingUnit = filters.pricingUnit;
        if (filters.cancellationPolicy)
            query.cancellationPolicy = filters.cancellationPolicy;
        if (filters.isInstantBookable !== undefined)
            query.isInstantBookable = filters.isInstantBookable;
        if (filters.minGuests)
            query['shortTermAmenities.maxGuests'] = { $gte: filters.minGuests };
        if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
            query.price = {};
            if (filters.minPrice !== undefined)
                query.price.$gte = filters.minPrice;
            if (filters.maxPrice !== undefined)
                query.price.$lte = filters.maxPrice;
        }
        if (filters.latitude && filters.longitude && filters.radius) {
            query.location = {
                $near: {
                    $geometry: { type: 'Point', coordinates: [filters.longitude, filters.latitude] },
                    $maxDistance: filters.radius * 1000,
                },
            };
        }
        await this.applyDateFilter(query, filters);
        const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
        const [properties, total] = await Promise.all([
            this.readList(query, { sort, skip, limit }, (0, boosted_first_1.usualOrder)(sortBy, sortOrder)),
            this.propertyModel.countDocuments(query),
        ]);
        await this.attachDateQuotes(properties, filters);
        return { properties: properties, total, page, totalPages: Math.ceil(total / limit) };
    }
    async applyDateFilter(query, filters) {
        if (!filters.checkIn || !filters.checkOut)
            return;
        if (!filters.flexDays) {
            const bookedIds = await this.getBookedPropertyIds(filters.checkIn, filters.checkOut);
            if (bookedIds.length > 0)
                query._id = { $nin: bookedIds };
            Object.assign(query, this.notHostBlockedFilter(filters.checkIn, filters.checkOut));
            return;
        }
        const windows = (0, flexible_dates_util_1.stayWindows)(filters.checkIn, filters.checkOut, filters.flexDays);
        const booked = (0, flexible_dates_util_1.bookedIdsPerWindow)(windows, await this.getBookingsAcross(windows));
        query.$and = [
            ...(query.$and ?? []),
            {
                $or: windows.map((window, i) => ({
                    ...(booked[i].length ? { _id: { $nin: booked[i] } } : {}),
                    ...this.notHostBlockedFilter(window.checkIn, window.checkOut),
                })),
            },
        ];
    }
    async attachDateQuotes(properties, filters) {
        if (!filters.checkIn || !filters.checkOut || !properties.length)
            return;
        if (!filters.flexDays) {
            await this.attachStayQuotes(properties, filters.checkIn, filters.checkOut, filters.minGuests);
            return;
        }
        const windows = (0, flexible_dates_util_1.stayWindows)(filters.checkIn, filters.checkOut, filters.flexDays);
        const ids = properties.map((p) => p._id);
        const [bookings, blocks] = await Promise.all([
            this.getBookingsAcross(windows, ids),
            this.propertyModel.find({ _id: { $in: ids } }).select('unavailableDates').lean().exec(),
        ]);
        const blocksById = new Map(blocks.map((p) => [String(p._id), p.unavailableDates ?? []]));
        const byWindow = new Map();
        for (const card of properties) {
            const open = (0, flexible_dates_util_1.firstOpenWindow)(windows, bookings.filter((b) => String(b.propertyId) === String(card._id)), blocksById.get(String(card._id)) ?? []);
            if (!open)
                continue;
            byWindow.set(open, [...(byWindow.get(open) ?? []), card]);
        }
        await Promise.all([...byWindow].map(([window, cards]) => this.attachStayQuotes(cards, window.checkIn, window.checkOut, filters.minGuests)));
    }
    async attachStayQuotes(properties, checkIn, checkOut, guests) {
        const start = new Date(Date.UTC(checkIn.getUTCFullYear(), checkIn.getUTCMonth(), checkIn.getUTCDate()));
        const nights = Math.round((checkOut.getTime() - start.getTime()) / 86_400_000);
        if (!(nights > 0) || nights > 365)
            return;
        const HOTEL = new Set(['hotel', 'motel', 'hostel', 'resort', 'guesthouse']);
        const ids = properties
            .filter((p) => p?.listingType === property_schema_1.ListingType.SHORT_TERM && !HOTEL.has(String(p?.type)))
            .map((p) => p._id);
        if (!ids.length)
            return;
        const pricing = await this.propertyModel
            .find({ _id: { $in: ids } })
            .select('price weekendPrice priceOverrides cleaningFee minNights maxNights weeklyDiscountPercent monthlyDiscountPercent customDiscountNights customDiscountPercent guestsIncluded extraGuestFee')
            .lean()
            .exec();
        const byId = new Map(pricing.map((p) => [String(p._id), p]));
        for (const card of properties) {
            const p = byId.get(String(card._id));
            if (!p)
                continue;
            const base = Number(p.price ?? 0);
            const weekend = Number(p.weekendPrice || 0);
            const overrides = p.priceOverrides ?? {};
            let nightsTotal = 0;
            const d = new Date(start);
            for (let i = 0; i < nights; i++) {
                const override = Number(overrides[d.toISOString().slice(0, 10)] || 0);
                const day = d.getUTCDay();
                nightsTotal += override > 0 ? override : weekend > 0 && (day === 5 || day === 6) ? weekend : base;
                d.setUTCDate(d.getUTCDate() + 1);
            }
            const included = Number(p.guestsIncluded) || 0;
            const fee = Number(p.extraGuestFee) || 0;
            if (guests && included > 0 && fee > 0)
                nightsTotal += Math.max(0, guests - included) * fee * nights;
            let pct = 0;
            if (nights >= 28 && Number(p.monthlyDiscountPercent) > 0)
                pct = Math.max(pct, Number(p.monthlyDiscountPercent));
            if (nights >= 7 && Number(p.weeklyDiscountPercent) > 0)
                pct = Math.max(pct, Number(p.weeklyDiscountPercent));
            if (Number(p.customDiscountNights) > 0 && nights >= Number(p.customDiscountNights) && Number(p.customDiscountPercent) > 0) {
                pct = Math.max(pct, Number(p.customDiscountPercent));
            }
            const discountAmount = pct > 0 ? Math.round((nightsTotal * pct) / 100) : 0;
            const cleaningFee = Number(p.cleaningFee ?? 0);
            card.stayQuote = {
                checkIn: start.toISOString().slice(0, 10),
                checkOut: new Date(start.getTime() + nights * 86_400_000).toISOString().slice(0, 10),
                nights,
                nightsTotal,
                discountPercent: pct,
                discountAmount,
                cleaningFee,
                total: nightsTotal - discountAmount + cleaningFee,
                minNights: Number(p.minNights ?? 1),
                meetsStayRules: nights >= Number(p.minNights ?? 1) && (p.maxNights == null || nights <= Number(p.maxNights)),
            };
        }
    }
    async blockDates(propertyId, dto, user) {
        const property = await this.propertyModel.findById(propertyId);
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        await this.assertCanManageCalendar(property, user);
        if (property.listingType !== property_schema_1.ListingType.SHORT_TERM) {
            throw new common_1.BadRequestException('Date blocking is only available for short-term listings');
        }
        const newRanges = dto.ranges.map((r) => {
            const from = new Date(r.from);
            const to = new Date(r.to);
            if (isNaN(from.getTime()) || isNaN(to.getTime())) {
                throw new common_1.BadRequestException(`Invalid date range: ${r.from} → ${r.to}`);
            }
            if (to < from) {
                throw new common_1.BadRequestException(`"to" must be after or equal to "from" in range: ${r.from} → ${r.to}`);
            }
            return { from, to: to.getTime() === from.getTime() ? new Date(from.getTime() + 86_400_000) : to, reason: r.reason };
        });
        const own = new Set((property.unavailableDates ?? []).filter((r) => r.source !== 'ical').map((r) => r.from.toISOString()));
        const toAdd = newRanges.filter((r) => !own.has(r.from.toISOString()));
        for (const r of newRanges.filter((x) => own.has(x.from.toISOString()))) {
            await this.propertyModel
                .updateOne({ _id: propertyId }, { $max: { 'unavailableDates.$[block].to': r.to } }, { arrayFilters: [{ 'block.from': r.from, 'block.source': { $ne: 'ical' } }] })
                .exec();
        }
        const updated = await this.propertyModel
            .findByIdAndUpdate(propertyId, { $push: { unavailableDates: { $each: toAdd } } }, { new: true })
            .lean()
            .exec();
        this.logger.log(`Blocked ${toAdd.length} date range(s) on property ${propertyId}`);
        return updated;
    }
    async unblockDates(propertyId, dto, user) {
        const property = await this.propertyModel.findById(propertyId).select('ownerId agentId listingType').lean().exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        await this.assertCanManageCalendar(property, user);
        const fromDatesToRemove = dto.fromDates.map((d) => {
            const parsed = new Date(d);
            if (isNaN(parsed.getTime()))
                throw new common_1.BadRequestException(`Invalid date: ${d}`);
            return parsed;
        });
        const updated = await this.propertyModel
            .findByIdAndUpdate(propertyId, { $pull: { unavailableDates: { from: { $in: fromDatesToRemove }, source: { $ne: 'ical' } } } }, { new: true })
            .lean()
            .exec();
        this.logger.log(`Unblocked ${fromDatesToRemove.length} date range(s) on property ${propertyId}`);
        return updated;
    }
    async getBlockedDates(propertyId) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const property = await this.propertyModel
            .findById(propertyId)
            .select('unavailableDates listingType')
            .lean()
            .exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        return {
            unavailableDates: (property.unavailableDates ?? []).map((r) => ({
                from: r.from,
                to: r.to,
                source: r.source ?? 'manual',
            })),
        };
    }
    async getCalendarSettings(propertyId, user) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const property = await this.propertyModel.findById(propertyId).exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        await this.assertCanManageCalendar(property, user);
        const baseUrl = (process.env.API_URL || process.env.BACKEND_URL || 'https://horohouse.com/api').replace(/\/+$/, '');
        let token = property.icalExportToken;
        if (!token) {
            token = (0, crypto_1.randomBytes)(24).toString('hex');
            await this.propertyModel.updateOne({ _id: property._id, icalExportToken: { $exists: false } }, { $set: { icalExportToken: token } });
            const fresh = await this.propertyModel.findById(property._id).select('icalExportToken').lean().exec();
            token = fresh?.icalExportToken ?? token;
        }
        return {
            basePrice: property.price ?? 0,
            weekendPrice: property.weekendPrice ?? null,
            priceOverrides: property.priceOverrides ?? {},
            minNights: property.minNights ?? 1,
            maxNights: property.maxNights ?? null,
            noticeDays: property.noticeDays ?? 0,
            windowMonths: property.windowMonths ?? 12,
            externalCalendars: property.externalCalendars ?? [],
            exportUrl: `${baseUrl}/properties/ical/${token}.ics`,
        };
    }
    async updateCalendarSettings(propertyId, dto, user) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const property = await this.propertyModel.findById(propertyId).exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        await this.assertCanManageCalendar(property, user);
        const update = {};
        if (dto.basePrice !== undefined)
            update.price = dto.basePrice;
        if (dto.weekendPrice !== undefined)
            update.weekendPrice = dto.weekendPrice;
        if (dto.minNights !== undefined)
            update.minNights = dto.minNights;
        if (dto.maxNights !== undefined)
            update.maxNights = dto.maxNights;
        if (dto.noticeDays !== undefined)
            update.noticeDays = dto.noticeDays;
        if (dto.windowMonths !== undefined)
            update.windowMonths = dto.windowMonths;
        await this.propertyModel.findByIdAndUpdate(propertyId, { $set: update }, { new: true }).exec();
        this.cacheInvalidate(`property_${propertyId}`);
        this.cacheInvalidate(`similar_${propertyId}`);
        this.cacheInvalidate('featured_');
        this.cacheInvalidate('recent_');
        return this.getCalendarSettings(propertyId, user);
    }
    async setCalendarPrices(propertyId, dto, user) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const property = await this.propertyModel.findById(propertyId).exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        await this.assertCanManageCalendar(property, user);
        const start = new Date(dto.from);
        const end = new Date(dto.to);
        if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
            throw new common_1.BadRequestException('Invalid date range');
        }
        const priceOverrides = { ...(property.priceOverrides || {}) };
        const cur = new Date(start);
        while (cur <= end) {
            const key = cur.toISOString().split('T')[0];
            if (dto.price === null || dto.price === undefined) {
                delete priceOverrides[key];
            }
            else {
                priceOverrides[key] = dto.price;
            }
            cur.setUTCDate(cur.getUTCDate() + 1);
        }
        await this.propertyModel.findByIdAndUpdate(propertyId, { $set: { priceOverrides } }, { new: true }).exec();
        return { priceOverrides };
    }
    async addExternalCalendar(propertyId, dto, user) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const property = await this.propertyModel.findById(propertyId).exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        await this.assertCanManageCalendar(property, user);
        const existing = (property.externalCalendars ?? []);
        if (existing.length >= MAX_EXTERNAL_CALENDARS) {
            throw new common_1.BadRequestException(`You can connect up to ${MAX_EXTERNAL_CALENDARS} calendars`);
        }
        const url = (0, ical_util_1.normalizeIcalUrl)(dto.url);
        await (0, ical_util_1.assertSafeIcalUrl)(url);
        if (existing.some((c) => c.url === url)) {
            throw new common_1.BadRequestException('This calendar is already connected');
        }
        const newCalendar = {
            id: new mongoose_2.Types.ObjectId().toString(),
            name: dto.name.trim(),
            url,
            lastSyncedAt: null,
            lastSyncError: null,
            lastSyncedCount: 0,
        };
        await this.propertyModel.findByIdAndUpdate(propertyId, { $push: { externalCalendars: newCalendar } }, { new: true }).exec();
        const result = await this.syncExternalCalendar(propertyId, newCalendar.id);
        return { ...newCalendar, ...result };
    }
    async syncExternalCalendar(propertyId, calendarId) {
        const property = await this.propertyModel.findById(propertyId).select('externalCalendars').lean().exec();
        const cal = (property?.externalCalendars ?? []).find((c) => c.id === calendarId);
        if (!cal)
            throw new common_1.NotFoundException('Calendar not found');
        try {
            const ranges = (0, ical_util_1.parseIcalRanges)(await (0, ical_util_1.fetchIcal)(cal.url)).slice(0, 1000);
            const now = new Date();
            await this.propertyModel.updateOne({ _id: propertyId }, { $pull: { unavailableDates: { source: 'ical', calendarId } } });
            await this.propertyModel.updateOne({ _id: propertyId, 'externalCalendars.id': calendarId }, {
                $push: {
                    unavailableDates: {
                        $each: ranges.map((r) => ({ from: r.from, to: r.to, reason: `${cal.name}: ${r.reason}`.slice(0, 120), source: 'ical', calendarId })),
                    },
                },
                $set: {
                    'externalCalendars.$.lastSyncedAt': now,
                    'externalCalendars.$.lastSyncError': null,
                    'externalCalendars.$.lastSyncedCount': ranges.length,
                },
            });
            this.logger.log(`iCal import ${calendarId} on ${propertyId}: ${ranges.length} range(s)`);
            return { lastSyncedAt: now, lastSyncError: null, lastSyncedCount: ranges.length };
        }
        catch (err) {
            const message = String(err?.response?.message ?? err?.message ?? 'Sync failed').slice(0, 200);
            await this.propertyModel.updateOne({ _id: propertyId, 'externalCalendars.id': calendarId }, { $set: { 'externalCalendars.$.lastSyncError': message } });
            this.logger.warn(`iCal import ${calendarId} on ${propertyId} failed: ${message}`);
            return { lastSyncedAt: cal.lastSyncedAt ?? null, lastSyncError: message, lastSyncedCount: cal.lastSyncedCount ?? 0 };
        }
    }
    async syncExternalCalendarForHost(propertyId, calendarId, user) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const property = await this.propertyModel.findById(propertyId).exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        await this.assertCanManageCalendar(property, user);
        return this.syncExternalCalendar(propertyId, calendarId);
    }
    async syncAllExternalCalendars() {
        const properties = await this.propertyModel
            .find({ 'externalCalendars.0': { $exists: true } })
            .select('_id externalCalendars.id')
            .lean()
            .exec();
        let synced = 0;
        for (const p of properties) {
            for (const cal of p.externalCalendars ?? []) {
                await this.syncExternalCalendar(String(p._id), cal.id);
                synced++;
            }
        }
        return synced;
    }
    async getIcalFeed(token) {
        if (!/^[a-f0-9]{48}$/.test(token))
            throw new common_1.NotFoundException('Calendar not found');
        const property = await this.propertyModel
            .findOne({ icalExportToken: token })
            .select('_id title unavailableDates')
            .lean()
            .exec();
        if (!property)
            throw new common_1.NotFoundException('Calendar not found');
        const since = new Date(Date.now() - 30 * 86_400_000);
        const now = new Date();
        let bookings = [];
        try {
            const bookingModel = this.propertyModel.db.model('Booking');
            bookings = await bookingModel
                .find({
                propertyId: property._id,
                status: { $in: ['confirmed', 'pending', 'completed'] },
                checkOut: { $gte: since },
                $and: [
                    { $or: [{ roomId: { $exists: false } }, { roomId: null }] },
                    { $or: [{ paymentStatus: 'paid' }, { expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }] },
                ],
            })
                .select('_id checkIn checkOut')
                .lean()
                .exec();
        }
        catch {
            this.logger.warn('Booking model not available — exporting blocked dates only');
        }
        const events = [
            ...bookings.map((b) => ({ uid: `booking-${b._id}`, from: new Date(b.checkIn), to: new Date(b.checkOut), summary: 'Reserved (HoroHouse)' })),
            ...(property.unavailableDates ?? [])
                .filter((r) => (r.source ?? 'manual') !== 'ical' && new Date(r.to) >= since)
                .map((r, i) => ({ uid: `block-${property._id}-${new Date(r.from).getTime()}-${i}`, from: new Date(r.from), to: new Date(r.to), summary: 'Not available' })),
        ];
        return (0, ical_util_1.buildIcalFeed)(`HoroHouse · ${property.title ?? 'Listing'}`, events);
    }
    async removeExternalCalendar(propertyId, calendarId, user) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const property = await this.propertyModel.findById(propertyId).exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        await this.assertCanManageCalendar(property, user);
        await this.propertyModel.findByIdAndUpdate(propertyId, { $pull: { externalCalendars: { id: calendarId }, unavailableDates: { source: 'ical', calendarId } } }, { new: true }).exec();
        return { success: true };
    }
    async getShortTermById(propertyId) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const property = await this.propertyModel
            .findOne({
            _id: new mongoose_2.Types.ObjectId(propertyId),
            listingType: property_schema_1.ListingType.SHORT_TERM,
            isActive: true,
            approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
        })
            .populate('ownerId', 'name profilePicture')
            .populate('agentId', 'name profilePicture agency')
            .lean()
            .exec();
        if (!property)
            throw new common_1.NotFoundException('Short-term property not found');
        delete property.externalCalendars;
        delete property.icalExportToken;
        delete property.contactPhone;
        delete property.contactWhatsApp;
        delete property.contactEmail;
        return {
            ...property,
            shortTermSummary: {
                pricePerNight: property.pricingUnit === 'nightly' ? property.price : null,
                pricingUnit: property.pricingUnit,
                minNights: property.minNights,
                maxNights: property.maxNights,
                cleaningFee: property.cleaningFee,
                isInstantBookable: property.isInstantBookable,
                cancellationPolicy: property.cancellationPolicy,
                checkInTime: property.shortTermAmenities?.checkInTime,
                checkOutTime: property.shortTermAmenities?.checkOutTime,
                maxGuests: property.shortTermAmenities?.maxGuests,
                advanceNoticeDays: property.advanceNoticeDays,
                bookingWindowDays: property.bookingWindowDays,
                noticeDays: property.noticeDays ?? 0,
                windowMonths: property.windowMonths ?? 12,
                weekendPrice: property.weekendPrice ?? null,
            },
        };
    }
    async trackTourView(propertyId) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            return;
        await this.propertyModel.findByIdAndUpdate(propertyId, { $inc: { tourViews: 1 } }).exec();
    }
    listingProjection() {
        return {
            title: 1,
            slug: 1,
            description: { $substrCP: [{ $ifNull: ['$description', ''] }, 0, 300] },
            price: 1,
            originalPrice: 1,
            pricingUnit: 1,
            type: 1,
            listingType: 1,
            weeklyDiscountPercent: 1,
            monthlyDiscountPercent: 1,
            customDiscountNights: 1,
            customDiscountPercent: 1,
            city: 1,
            address: 1,
            neighborhood: 1,
            country: 1,
            images: { $slice: 10 },
            amenities: 1,
            shortTermAmenities: 1,
            isInstantBookable: 1,
            cancellationPolicy: 1,
            isFeatured: 1,
            isVerified: 1,
            isStudentFriendly: 1,
            viewsCount: 1,
            awaitingHostConfirmation: 1,
            location: 1,
            latitude: 1,
            longitude: 1,
            approvalStatus: 1,
            isActive: 1,
            availability: 1,
            averageRating: 1,
            reviewCount: 1,
            starRating: 1,
            ownerId: 1,
            agentId: 1,
            createdAt: 1,
            area: 1,
            floorNumber: 1,
            totalFloors: 1,
            depositAmount: 1,
            maintenanceFee: 1,
            yearBuilt: 1,
            pricePerSqm: 1,
        };
    }
    buildBaseListQuery(filters, includeInactive) {
        const query = {};
        if (!includeInactive) {
            query.isActive = true;
            query.approvalStatus = property_schema_1.ApprovalStatus.APPROVED;
            query.availability = property_schema_1.PropertyStatus.ACTIVE;
        }
        if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
            query.price = {};
            if (filters.minPrice !== undefined)
                query.price.$gte = filters.minPrice;
            if (filters.maxPrice !== undefined)
                query.price.$lte = filters.maxPrice;
        }
        if (filters.propertyType)
            query.type = filters.propertyType;
        if (filters.listingType)
            query.listingType = filters.listingType;
        if (filters.city)
            query.city = (0, regex_util_1.cityRegex)(filters.city);
        if (filters.neighborhood)
            query.neighborhood = new RegExp((0, regex_util_1.escapeRegex)(filters.neighborhood.trim()), 'i');
        if (filters.bedrooms)
            query['amenities.bedrooms'] = { $gte: filters.bedrooms };
        if (filters.bathrooms)
            query['amenities.bathrooms'] = { $gte: filters.bathrooms };
        if (filters.furnished !== undefined)
            query['amenities.furnished'] = filters.furnished;
        if (filters.isStudentFriendly)
            query.isStudentFriendly = true;
        if (filters.isFeatured)
            query.isFeatured = true;
        if (filters.amenities?.length) {
            query.$and = filters.amenities.map((a) => ({ [`amenities.${a}`]: true }));
        }
        if (filters.isInstantBookable !== undefined)
            query.isInstantBookable = filters.isInstantBookable;
        if (filters.pricingUnit)
            query.pricingUnit = filters.pricingUnit;
        if (filters.cancellationPolicy)
            query.cancellationPolicy = filters.cancellationPolicy;
        if (filters.minGuests)
            query['shortTermAmenities.maxGuests'] = { $gte: filters.minGuests };
        if (filters.minArea !== undefined || filters.maxArea !== undefined) {
            query.area = {};
            if (filters.minArea !== undefined)
                query.area.$gte = filters.minArea;
            if (filters.maxArea !== undefined)
                query.area.$lte = filters.maxArea;
        }
        if (filters.latitude && filters.longitude) {
            if (filters.radius) {
                query.location = {
                    $near: {
                        $geometry: { type: 'Point', coordinates: [filters.longitude, filters.latitude] },
                        $maxDistance: filters.radius * 1000,
                    },
                };
            }
        }
        if (filters.bounds) {
            const { northeast, southwest } = filters.bounds;
            query.location = {
                $geoWithin: {
                    $box: [
                        [southwest.lng, southwest.lat],
                        [northeast.lng, northeast.lat],
                    ],
                },
            };
        }
        return query;
    }
    buildFilterQuery(filters) {
        const query = {};
        if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
            query.price = {};
            if (filters.minPrice !== undefined)
                query.price.$gte = filters.minPrice;
            if (filters.maxPrice !== undefined)
                query.price.$lte = filters.maxPrice;
        }
        if (filters.propertyType)
            query.type = filters.propertyType;
        if (filters.listingType)
            query.listingType = filters.listingType;
        if (filters.city)
            query.city = (0, regex_util_1.cityRegex)(filters.city);
        if (filters.bedrooms)
            query['amenities.bedrooms'] = { $gte: filters.bedrooms };
        if (filters.bathrooms)
            query['amenities.bathrooms'] = { $gte: filters.bathrooms };
        return query;
    }
    fireAnalytics(user, filters, total) {
        this.historyService
            .logActivity({
            userId: user._id,
            activityType: history_schema_1.ActivityType.SEARCH,
            searchQuery: JSON.stringify(filters),
            searchFilters: filters,
            resultsCount: total,
            userLocation: filters.latitude && filters.longitude
                ? { type: 'Point', coordinates: [filters.longitude, filters.latitude] }
                : undefined,
            city: filters.city,
        })
            .catch((e) => this.logger.error('History log failed', e));
        this.userInteractionsService
            .trackInteraction({
            userId: user._id,
            interactionType: user_interaction_schema_1.InteractionType.SEARCH,
            source: user_interaction_schema_1.InteractionSource.SEARCH_RESULTS,
            city: filters.city,
            metadata: { searchFilters: filters, resultsCount: total },
            location: filters.latitude && filters.longitude
                ? { type: 'Point', coordinates: [filters.longitude, filters.latitude] }
                : undefined,
        })
            .catch((e) => this.logger.error('Interaction track failed', e));
    }
    async updateRecentlyViewed(userId, propertyId) {
        try {
            await this.userModel.updateOne({ _id: userId }, { $pull: { recentlyViewed: { propertyId } } });
            await this.userModel.updateOne({ _id: userId }, {
                $push: {
                    recentlyViewed: {
                        $each: [{ propertyId, viewedAt: new Date() }],
                        $position: 0,
                        $slice: 50
                    }
                }
            });
        }
        catch (error) {
            this.logger.error('Failed to update recently viewed:', error);
        }
    }
    async getBookedPropertyIds(checkIn, checkOut) {
        const bookings = await this.getBookingsAcross([{ checkIn, checkOut }]);
        return bookings.map((b) => b.propertyId);
    }
    async getBookingsAcross(windows, propertyIds) {
        try {
            const bookingModel = this.propertyModel.db.model('Booking');
            if (!bookingModel)
                return [];
            const now = new Date();
            const earliest = new Date(Math.min(...windows.map((w) => w.checkIn.getTime())));
            const latest = new Date(Math.max(...windows.map((w) => w.checkOut.getTime())));
            return await bookingModel
                .find({
                ...(propertyIds ? { propertyId: { $in: propertyIds } } : {}),
                status: { $in: ['confirmed', 'pending', 'completed'] },
                checkIn: { $lt: latest },
                checkOut: { $gt: earliest },
                $and: [
                    { $or: [{ roomId: { $exists: false } }, { roomId: null }] },
                    (0, calendar_hold_1.calendarHoldFilter)(now),
                ],
            })
                .select('propertyId checkIn checkOut')
                .lean()
                .exec();
        }
        catch {
            this.logger.warn('Booking model not available — skipping availability filter');
            return [];
        }
    }
    notHostBlockedFilter(checkIn, checkOut) {
        return {
            unavailableDates: { $not: { $elemMatch: { from: { $lt: checkOut }, to: { $gt: checkIn } } } },
        };
    }
    assertListingLocation(lat, lng) {
        if (!(0, geo_util_1.isInCameroon)(lat, lng)) {
            throw new common_1.BadRequestException('HoroHouse listings must be in Cameroon for now. Move the pin to your property in Cameroon.');
        }
    }
    toMergeSet(dto, current) {
        const MERGED = new Set(['amenities', 'shortTermAmenities', 'houseRules', 'studentDetails']);
        const canMerge = (key) => {
            const existing = current?.[key];
            return existing === undefined || (existing !== null && typeof existing === 'object' && !Array.isArray(existing));
        };
        const out = {};
        for (const [key, value] of Object.entries(dto)) {
            if (value === undefined)
                continue;
            if (MERGED.has(key) && canMerge(key) && value && typeof value === 'object' && !Array.isArray(value)) {
                for (const [sub, subValue] of Object.entries(value)) {
                    if (subValue !== undefined)
                        out[`${key}.${sub}`] = subValue;
                }
            }
            else {
                out[key] = value;
            }
        }
        return out;
    }
    async countActiveBookings(propertyId) {
        try {
            const bookingModel = this.propertyModel.db.model('Booking');
            const now = new Date();
            const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
            return await bookingModel.countDocuments({
                propertyId: new mongoose_2.Types.ObjectId(propertyId),
                status: { $in: ['pending', 'confirmed'] },
                checkOut: { $gte: today },
                $or: [{ paymentStatus: 'paid' }, { expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
            });
        }
        catch {
            return 0;
        }
    }
    isValidCoordinate(lat, lng) {
        return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }
    generateSlug(title) {
        const base = title
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .trim();
        const suffix = Math.random().toString(36).slice(2, 7);
        return `${base}-${suffix}`;
    }
    generateKeywords(property) {
        const raw = [];
        if (property.title)
            raw.push(...property.title.toLowerCase().split(' '));
        if (property.description)
            raw.push(...property.description.toLowerCase().split(' '));
        if (property.city)
            raw.push(property.city.toLowerCase());
        if (property.neighborhood)
            raw.push(...property.neighborhood.toLowerCase().split(' '));
        if (property.type)
            raw.push(property.type.toString().toLowerCase());
        if (property.listingType) {
            raw.push(property.listingType.toString().toLowerCase());
            if (property.listingType === 'rent')
                raw.push('location', 'louer', 'rental');
            if (property.listingType === 'short_term')
                raw.push('sejour', 'nuit', 'hotel', 'airbnb');
            if (property.listingType === 'event_hall')
                raw.push('salle', 'fete', 'mariage', 'evenement', 'reception', 'event', 'hall', 'party');
        }
        if (property.amenities?.furnished)
            raw.push('meuble', 'furnished');
        return [...new Set(raw)].filter((k) => k.length > 2);
    }
    validateShortTermFields(dto) {
        if (!dto.pricingUnit) {
            throw new common_1.BadRequestException('pricingUnit is required for short-term listings');
        }
        if (dto.minNights && dto.maxNights && dto.minNights > dto.maxNights) {
            throw new common_1.BadRequestException('minNights cannot be greater than maxNights');
        }
        if (dto.shortTermAmenities?.checkInTime && !/^\d{2}:\d{2}$/.test(dto.shortTermAmenities.checkInTime)) {
            throw new common_1.BadRequestException('checkInTime must be in HH:mm format');
        }
        if (dto.shortTermAmenities?.checkOutTime && !/^\d{2}:\d{2}$/.test(dto.shortTermAmenities.checkOutTime)) {
            throw new common_1.BadRequestException('checkOutTime must be in HH:mm format');
        }
    }
    async assertCanManageCalendar(property, user) {
        try {
            this.assertCanManage(property, user);
        }
        catch (err) {
            if (!(await this.coHosts.isActive(user._id, property._id)))
                throw err;
        }
    }
    async assertCanManageById(propertyId, user) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.NotFoundException('Property not found');
        const property = await this.propertyModel.findById(propertyId).select('ownerId agentId hostId coHosts').exec();
        if (!property)
            throw new common_1.NotFoundException('Property not found');
        this.assertCanManage(property, user);
    }
    assertCanManage(property, user) {
        const isOwner = property.ownerId.toString() === user._id.toString();
        const isAgent = property.agentId?.toString() === user._id.toString();
        const isAdmin = user.role === user_schema_1.UserRole.ADMIN;
        if (!isOwner && !isAgent && !isAdmin) {
            throw new common_1.ForbiddenException('You can only manage your own properties');
        }
    }
};
exports.PropertiesService = PropertiesService;
exports.PropertiesService = PropertiesService = PropertiesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(6, (0, common_1.Optional)()),
    __param(7, (0, common_1.Optional)()),
    __param(8, (0, common_1.Optional)()),
    __param(9, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, history_service_1.HistoryService,
        user_interactions_service_1.UserInteractionsService,
        watermark_service_1.WatermarkService,
        co_hosts_service_1.CoHostsService,
        host_plans_service_1.HostPlansService,
        host_insights_service_1.HostInsightsService,
        nearby_service_1.NearbyService,
        notifications_service_1.NotificationsService])
], PropertiesService);
//# sourceMappingURL=properties.service.js.map