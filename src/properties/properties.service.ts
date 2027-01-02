import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Logger,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { HostPlansService } from '../host-plans/host-plans.service';
import { HostInsightsService } from '../host-plans/host-insights.service';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import axios from 'axios';
import { randomBytes } from 'crypto';
import { isInCameroon, LISTING_COUNTRY } from '../common/geo.util';
import { buildIcalFeed, fetchIcal, normalizeIcalUrl, assertSafeIcalUrl, parseIcalRanges } from '../common/ical.util';

/** Most external calendars a listing can import (Airbnb, Booking.com, Google…). */
const MAX_EXTERNAL_CALENDARS = 5;
/** Different public searches kept in memory at once (each for 30 s) */
const MAX_KEPT_LISTS = 100;
import { uploadBufferToCloudinary, deleteFromCloudinary } from '../utils/cloudinary';
import { WatermarkService } from '../watermark/watermark.service';
import { CoHostsService } from '../co-hosts/co-hosts.service';
import { bookedIdsPerWindow, firstOpenWindow, StayWindow, stayWindows } from './flexible-dates.util';

import {
  Property,
  PropertyDocument,
  PropertyType,
  PropertyStatus,
  ApprovalStatus,
  ListingType,
  PricingUnit,
  CancellationPolicy,
} from './schemas/property.schema';
import { User, UserRole, UserDocument } from '../users/schemas/user.schema';
import { hasArea } from '../auth/team-areas';
import { boostedFirst, usualOrder } from './boosted-first';
import { homeCard, type HomeLists } from './home-lists';
import { warmPhotos } from '../utils/warm-photos';
import { HistoryService } from '../history/history.service';
import { ActivityType } from '../history/schemas/history.schema';
import { UserInteractionsService } from '../user-interactions/user-interactions.service';
import { InteractionType, InteractionSource } from '../user-interactions/schemas/user-interaction.schema';
import {
  BlockDatesDto,
  UnblockDatesDto,
  CreatePropertyDto,
  UpdatePropertyDto,
  UpdateCalendarSettingsDto,
  SetCalendarPricesDto,
  AddExternalCalendarDto,
} from './dto/property.dto';
import { cityRegex, escapeRegex } from '../common/regex.util';
import { townOf } from '../common/city.util';
import { NearbyService, NearbyPlace, NEARBY_RADIUS } from '../geocoding/nearby.service';
import { calendarHoldFilter } from '../bookings/calendar-hold';
import { cleanEventHall, hallFromPrice } from './event-hall';
import { cleanAmenities, withCaption } from './place-details';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PropertySearchFilters {
  minPrice?: number;
  maxPrice?: number;
  propertyType?: PropertyType;
  listingType?: ListingType;
  city?: string;
  bedrooms?: number;
  bathrooms?: number;
  amenities?: string[];
  latitude?: number;
  longitude?: number;
  radius?: number;
  bounds?: {
    northeast: { lat: number; lng: number };
    southwest: { lat: number; lng: number };
  };
  isInstantBookable?: boolean;
  minGuests?: number;
  cancellationPolicy?: CancellationPolicy;
  pricingUnit?: PricingUnit;
  checkIn?: Date;
  checkOut?: Date;
  /** Also match the same stay moved this many days either way */
  flexDays?: number;
  // Long-term / landlord-specific filters
  minArea?: number;
  maxArea?: number;
  furnished?: boolean;
  neighborhood?: string;
  // Home screen sections: student mode and "Promoted"
  isStudentFriendly?: boolean;
  isFeatured?: boolean;
}

export interface PropertySearchOptions {
  /** false: no paid boosts at the top (the "just listed" rows) */
  boosts?: boolean;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  includeInactive?: boolean;
}

// ─── Cache Entry ──────────────────────────────────────────────────────────────

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

// ─── Service ──────────────────────────────────────────────────────────────────

/** Which listings a short list (nearby, most viewed) is made of */
export interface ListingKindFilter { listingType?: string; propertyType?: string; isStudentFriendly?: boolean }

/** Only known values reach the query: anything else leaves the list unfiltered */
export function listingKindQuery(kind: ListingKindFilter): Record<string, unknown> {
  return {
    ...(Object.values(ListingType).includes(kind.listingType as ListingType) ? { listingType: kind.listingType } : {}),
    ...(Object.values(PropertyType).includes(kind.propertyType as PropertyType) ? { type: kind.propertyType } : {}),
    ...(kind.isStudentFriendly ? { isStudentFriendly: true } : {}),
  };
}

/** Shown when someone tries to list or switch on a home for sale */
const SALE_GONE = 'Homes for sale are no longer listed on HoroHouse. You can list it to rent instead.';

@Injectable()
export class PropertiesService implements OnModuleInit {
  private readonly logger = new Logger(PropertiesService.name);

  // ── In-memory TTL cache (replace with Redis in production) ────────────────
  private readonly cache = new Map<string, CacheEntry<any>>();
  private readonly CACHE_TTL_MS = 60_000; // 1 minute default
  private readonly POPULAR_CITIES_TTL_MS = 5 * 60_000; // 5 minutes
  private readonly FEATURED_TTL_MS = 2 * 60_000; // 2 minutes

  constructor(
    @InjectModel(Property.name) private propertyModel: Model<PropertyDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private historyService: HistoryService,
    private userInteractionsService: UserInteractionsService,
    private watermarkService: WatermarkService,
    private coHosts: CoHostsService,
    @Optional() private readonly hostPlans?: HostPlansService,
    @Optional() private readonly hostInsights?: HostInsightsService,
    @Optional() private readonly nearby?: NearbyService,
    @Optional() private readonly notifications?: NotificationsService,
  ) { }

  /**
   * Tells a listing's owner (and its agent, if another person) that HoroHouse approved or
   * refused it: in the app and on the phone, in their language. Tapping it opens the listing,
   * which shows the reason and an "Edit listing" button when it was refused.
   * Never blocks the decision: a failure is only logged.
   */
  private async notifyReviewDecision(listing: any, approved: boolean, reason?: string, forHost = false): Promise<void> {
    if (!this.notifications || !listing) return;
    const id = String(listing._id ?? '');
    const title = String(listing.title ?? '').trim() || 'Your listing';
    const people = [listing.ownerId, listing.agentId]
      .map((p: any) => String(p?._id ?? p ?? ''))
      .filter((p, i, all) => Types.ObjectId.isValid(p) && all.indexOf(p) === i);

    const why = reason?.trim();
    // Set up by the team: approved, but it's the host who puts it online
    const en = approved && forHost
      ? { title: 'Your home is ready to publish', message: `"${title}" was approved. Check it and tap Publish to open it to guests.` }
      : approved
      ? { title: 'Your listing is live', message: `"${title}" was approved. Guests can now find it.` }
      : {
          title: 'Your listing wasn’t approved',
          message: `"${title}" needs changes${why ? `: ${why}` : '.'} Edit it and we’ll check it again.`,
        };
    const fr = approved && forHost
      ? { title: 'Votre logement est prêt à être publié', message: `« ${title} » a été approuvée. Vérifiez-la et touchez Publier pour l’ouvrir aux voyageurs.` }
      : approved
      ? { title: 'Votre annonce est en ligne', message: `« ${title} » a été approuvée. Les voyageurs peuvent maintenant la trouver.` }
      : {
          title: 'Votre annonce n’a pas été approuvée',
          message: `« ${title} » doit être modifiée${why ? ` : ${why}` : '.'} Modifiez-la et nous la vérifierons à nouveau.`,
        };

    await Promise.all(
      people.map((userId) =>
        this.notifications!.create(
          {
            userId,
            type: NotificationType.PROPERTY_UPDATE,
            ...en,
            link: approved && forHost ? '/(tabs)/properties' : `/property/${id}`,
            // propertyId: the push carries the listing's photo
            metadata: { propertyId: id, kind: approved ? 'listing_approved' : 'listing_rejected', ...(why ? { reason: why } : {}) },
          } as any,
          fr,
        ).catch((e: any) => this.logger.error(`Listing ${id}: review notice to ${userId} failed: ${e?.message}`)),
      ),
    );
  }

  /**
   * Churches, mosques, hospitals, restaurants, schools… near a listing.
   * Kept on the listing for a month (or until it moves), so OpenStreetMap is asked rarely.
   */
  async getNearby(id: string): Promise<{ radius: number; places: NearbyPlace[] }> {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Property not found');
    const p: any = await this.propertyModel.findById(id).select('+nearbyPlaces latitude longitude location isActive').lean().exec();
    if (!p) throw new NotFoundException('Property not found');
    const lat = Number(p.latitude ?? p.location?.coordinates?.[1]);
    const lon = Number(p.longitude ?? p.location?.coordinates?.[0]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return { radius: NEARBY_RADIUS, places: [] };

    const cached = p.nearbyPlaces;
    const fresh = cached?.fetchedAt && Date.now() - new Date(cached.fetchedAt).getTime() < 30 * 24 * 60 * 60 * 1000;
    const samePlace = cached && Math.abs(cached.lat - lat) < 0.0005 && Math.abs(cached.lon - lon) < 0.0005;
    if (fresh && samePlace) return { radius: NEARBY_RADIUS, places: cached.places ?? [] };
    if (!this.nearby) return { radius: NEARBY_RADIUS, places: cached?.places ?? [] };

    try {
      const places = await this.nearby.around(lat, lon);
      await this.propertyModel.updateOne({ _id: id }, { $set: { nearbyPlaces: { fetchedAt: new Date(), lat, lon, places } } }).exec();
      return { radius: NEARBY_RADIUS, places };
    } catch (err) {
      // OpenStreetMap busy: an older list is better than none
      if (cached?.places?.length && samePlace) return { radius: NEARBY_RADIUS, places: cached.places };
      throw err;
    }
  }

  // ── Ensure DB indexes exist on startup ────────────────────────────────────

  async onModuleInit(): Promise<void> {
    await this.ensureIndexes();
    await this.hideSaleListings();
  }

  /**
   * Selling was removed from HoroHouse: homes listed for sale are hidden (switched off, never
   * deleted), so their owners keep them and nothing is lost. Runs on every start; it only
   * touches listings still switched on, so after the first time it changes nothing.
   */
  private async hideSaleListings(): Promise<void> {
    try {
      const res = await this.propertyModel
        .updateMany({ listingType: ListingType.SALE, isActive: true }, { $set: { isActive: false } })
        .exec();
      if (res.modifiedCount > 0) {
        this.cacheInvalidate('featured_'); this.cacheInvalidate('home_');
        this.cacheInvalidate('recent_');
        this.logger.log(`Selling removed: ${res.modifiedCount} listing(s) for sale switched off`);
      }
    } catch (e: any) {
      this.logger.error(`Could not switch off listings for sale: ${e?.message}`);
    }
  }

  /**
   * Create all performance-critical indexes declaratively.
   * Running createIndex with the same spec is idempotent — safe to call on every boot.
   */
  private async ensureIndexes(): Promise<void> {
    try {
      const col = this.propertyModel.collection;

      await Promise.all([
        // Geospatial — required for $near / $geoWithin
        col.createIndex({ location: '2dsphere' } as any),

        // Full-text search on keywords
        col.createIndex({ title: 'text', description: 'text', city: 'text', neighborhood: 'text', keywords: 'text' } as any),
        // Primary listing feed — most common query shape
        col.createIndex(
          { isActive: 1, approvalStatus: 1, availability: 1, createdAt: -1 },
          { background: true } as any,
        ),

        // Owner's property list
        col.createIndex({ ownerId: 1, createdAt: -1 }, { background: true } as any),

        // City browse
        col.createIndex({ city: 1, isActive: 1, price: 1 }, { background: true } as any),

        // Short-term browse
        col.createIndex(
          { listingType: 1, isActive: 1, approvalStatus: 1, availability: 1, createdAt: -1 },
          { background: true } as any,
        ),

        // Popularity sort
        col.createIndex({ viewsCount: -1, isActive: 1 }, { background: true } as any),

        // Featured
        col.createIndex({ isFeatured: 1, isActive: 1, createdAt: -1 }, { background: true } as any),

        // Slug lookups
        col.createIndex({ slug: 1 }, { unique: true, sparse: true, background: true } as any),
      ]);

      this.logger.log('✅ Property indexes ensured');
    } catch (err) {
      this.logger.error('Failed to ensure property indexes:', err);
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // CACHE HELPERS
  // ════════════════════════════════════════════════════════════════════════════

  private cacheGet<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.data as T;
  }

  private cacheSet<T>(key: string, data: T, ttlMs = this.CACHE_TTL_MS): void {
    this.cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  }

  private cacheInvalidate(pattern: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(pattern)) this.cache.delete(key);
    }
    // Whatever changes the home changes the search lists too
    if (pattern === 'home_') this.cacheInvalidate('list_');
  }

  /** The same work asked several times within `ttlMs` is done once. Kept small: the oldest go first. */
  private shared<T>(key: string, ttlMs: number, work: () => Promise<T>): Promise<T> {
    const kept = this.cacheGet<Promise<T>>(key);
    if (kept) return kept;
    const lists = [...this.cache.keys()].filter((k) => k.startsWith('list_'));
    if (lists.length >= MAX_KEPT_LISTS) lists.slice(0, lists.length - MAX_KEPT_LISTS + 1).forEach((k) => this.cache.delete(k));
    const asked = work();
    this.cacheSet(key, asked, ttlMs);
    // A failure isn't kept: the next person asks again
    asked.catch(() => this.cache.delete(key));
    return asked;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // CREATE
  // ════════════════════════════════════════════════════════════════════════════

  async create(createPropertyDto: CreatePropertyDto, user: User): Promise<Property> {
    try {
      const { latitude, longitude, onBehalfOf, ...restDto } = createPropertyDto;

      if (latitude !== undefined && longitude !== undefined) {
        if (!this.isValidCoordinate(latitude, longitude)) {
          throw new BadRequestException('Invalid coordinates provided');
        }
        this.assertListingLocation(latitude, longitude);
      }

      const locationData =
        latitude !== undefined && longitude !== undefined
          ? {
            location: {
              type: 'Point' as const,
              coordinates: [Number(longitude), Number(latitude)] as [number, number],
            },
          }
          : {};

      const isAdmin = user.role === UserRole.ADMIN;

      if ((createPropertyDto.listingType as string) === ListingType.SALE) {
        throw new BadRequestException(SALE_GONE);
      }
      // Event halls: cleaned details; the card price is the lowest slot, charged per day
      if (createPropertyDto.listingType === ListingType.EVENT_HALL) {
        const hall = cleanEventHall(createPropertyDto.eventHall);
        (restDto as any).eventHall = hall;
        (restDto as any).price = hallFromPrice(hall);
        (restDto as any).type = PropertyType.EVENT_HALL;
        createPropertyDto.pricingUnit = PricingUnit.DAILY;
      } else {
        delete (restDto as any).eventHall;
      }

      if (createPropertyDto.listingType === ListingType.SHORT_TERM) {
        this.validateShortTermFields(createPropertyDto);
      }
      if (restDto.amenities) restDto.amenities = cleanAmenities(restDto.amenities);

      // An admin setting the listing up for a host: it's the host's from the start (bookings,
      // payouts, calendar and inbox all follow ownerId), approved, and hidden until they confirm.
      let owner: { _id: any; role: string } = { _id: user._id, role: user.role };
      const forHost = isAdmin && !!onBehalfOf;
      if (forHost) {
        const host = await this.userModel.findById(onBehalfOf).select('_id role isActive').lean().exec();
        if (!host || (host as any).isActive === false) throw new BadRequestException('Host account not found');
        if (![UserRole.HOST, UserRole.AGENT, UserRole.LANDLORD].includes((host as any).role)) {
          throw new BadRequestException('This account is not a host, landlord or agent account');
        }
        owner = { _id: (host as any)._id, role: (host as any).role };
      }

      const property = new this.propertyModel({
        ...restDto,
        ...locationData,
        latitude,
        longitude,
        ownerId: owner._id,
        agentId: owner.role === UserRole.AGENT ? owner._id : undefined,
        slug: this.generateSlug(createPropertyDto.title),
        keywords: this.generateKeywords(createPropertyDto),
        approvalStatus: isAdmin ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING,
        isActive: isAdmin && !forHost,
        ...(forHost && { publishedBy: user._id, awaitingHostConfirmation: true }),
        pricingUnit: createPropertyDto.pricingUnit ?? PricingUnit.NIGHTLY,
        minNights: createPropertyDto.minNights ?? 1,
        maxNights: createPropertyDto.maxNights ?? 365,
        cleaningFee: createPropertyDto.cleaningFee ?? 0,
        serviceFee: createPropertyDto.serviceFee ?? 0,
        // The real town, even when the map answered with a district or a region
        city: townOf(createPropertyDto),
        country: LISTING_COUNTRY,
        shortTermAmenities: createPropertyDto.shortTermAmenities ?? {},
        houseRules: createPropertyDto.houseRules ?? {},
        isInstantBookable: createPropertyDto.isInstantBookable ?? false,
        cancellationPolicy: createPropertyDto.cancellationPolicy ?? CancellationPolicy.FLEXIBLE,
        advanceNoticeDays: createPropertyDto.advanceNoticeDays ?? 0,
        bookingWindowDays: createPropertyDto.bookingWindowDays ?? 365,
        originalPrice: createPropertyDto.originalPrice ?? null,
        customDiscountNights: createPropertyDto.customDiscountNights ?? null,
        customDiscountPercent: createPropertyDto.customDiscountPercent ?? null,
        unavailableDates: [],
      });

      const savedProperty = await property.save();

      // Invalidate caches that may now be stale
      this.cacheInvalidate('popular_cities');
      this.cacheInvalidate('recent_');
      this.cacheInvalidate('featured_'); this.cacheInvalidate('home_');

      this.logger.log(
        `Property created: ${savedProperty._id} by user ${user._id} (approvalStatus: ${savedProperty.approvalStatus})`,
      );

      // A listing waiting for HoroHouse: the listings team hears about it (app, phone, email).
      // Listings an admin adds are approved already. Never blocks the save.
      if (savedProperty.approvalStatus === ApprovalStatus.PENDING) {
        const kinds: Record<string, string> = { short_term: 'short stay', rent: 'to rent', sale: 'for sale' };
        const kind = kinds[String(createPropertyDto.listingType)] ?? '';
        const city = String(createPropertyDto.city ?? '').trim();
        const where = [kind, city].filter(Boolean).join(', ');
        const by = String((user as any).name ?? '').trim();
        const title = String(createPropertyDto.title ?? '').trim() || 'A listing';
        void this.notifications
          ?.notifyAdmins({
            title: 'New listing waiting for approval',
            message: `"${title}"${where ? ` (${where})` : ''}${by ? ` by ${by}` : ''} is waiting for approval.`,
            link: '/admin/properties?filter=pending',
            metadata: { kind: 'listing_submitted', propertyId: String(savedProperty._id) },
          })
          .catch((e: any) => this.logger.error(`Listing ${savedProperty._id}: new-listing alert failed: ${e?.message}`));
      }

      return savedProperty;
    } catch (error) {
      this.logger.error('Error creating property:', error);
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // FIND ALL  (main listing feed)
  // ════════════════════════════════════════════════════════════════════════════

  /** One page of a public list. In the usual order, boosted listings come first. */
  private readList(query: any, at: { sort: any; skip: number; limit: number }, boosts: boolean): Promise<any[]> {
    const read = (q: any, skip: number, limit: number): Promise<any[]> =>
      this.propertyModel
        .find(q)
        .select(this.listingProjection())
        .populate('ownerId', 'name profilePicture')
        .populate('agentId', 'name profilePicture agency')
        .sort(at.sort)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec() as Promise<any[]>;
    return boosts ? boostedFirst(this.propertyModel as any, query, at, read) : read(query, at.skip, at.limit);
  }

  async findAll(
    filters: PropertySearchFilters = {},
    options: PropertySearchOptions = {},
    user?: User,
  ): Promise<{ properties: Property[]; total: number; page: number; totalPages: number }> {
    try {
      const {
        page = 1,
        limit = 20,
        sortBy = 'createdAt',
        sortOrder = 'desc',
        includeInactive = false,
      } = options;

      const skip = (page - 1) * limit;
      const query = this.buildBaseListQuery(filters, includeInactive);
      const sort: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

      await this.applyDateFilter(query, filters);

      // Main query + count in parallel — both use .lean() to skip hydration
      const boosts = !includeInactive && options.boosts !== false && usualOrder(sortBy, sortOrder);
      const read = () => Promise.all([
        this.readList(query, { sort, skip, limit }, boosts),
        this.propertyModel.countDocuments(query),
      ]);
      // The public list is the same for everyone: many people asking at once share one read.
      // Not with dates (prices for those nights are added to each listing) nor for admins.
      const dated = !!(filters.checkIn || filters.checkOut);
      const [properties, total] = includeInactive || dated
        ? await read()
        : await this.shared(`list_${JSON.stringify([filters, page, limit, sortBy, sortOrder, boosts])}`, 30_000, read);

      await this.attachDateQuotes(properties as any[], filters);

      // ── Fire-and-forget analytics (don't block the response) ──────────────
      if (user) {
        this.fireAnalytics(user, filters, total);
      }

      return { properties: properties as unknown as Property[], total, page, totalPages: Math.ceil(total / limit) };
    } catch (error) {
      this.logger.error('Error finding properties:', error);
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // FIND NEARBY
  // ════════════════════════════════════════════════════════════════════════════

  async findNearby(
    latitude: number,
    longitude: number,
    radiusKm = 5,
    limit = 10,
    user?: User,
    kind: ListingKindFilter = {},
  ): Promise<Property[]> {
    try {
      if (!this.isValidCoordinate(latitude, longitude)) {
        throw new BadRequestException('Invalid coordinates provided');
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
          approvalStatus: ApprovalStatus.APPROVED,
          availability: PropertyStatus.ACTIVE,
          ...listingKindQuery(kind),
        })
        .select(this.listingProjection())
        .populate('ownerId', 'name profilePicture')
        .populate('agentId', 'name profilePicture agency')
        .limit(limit)
        .lean()
        .exec();

      // Fire-and-forget
      if (user) {
        this.historyService
          .logActivity({
            userId: user._id,
            activityType: ActivityType.SEARCH,
            searchQuery: `nearby:${latitude},${longitude},${radiusKm}km`,
            resultsCount: properties.length,
            userLocation: { type: 'Point', coordinates: [longitude, latitude] },
          })
          .catch((e) => this.logger.error('History log failed', e));

        this.userInteractionsService
          .trackInteraction({
            userId: user._id,
            interactionType: InteractionType.MAP_VIEW,
            source: InteractionSource.MAP,
            location: { type: 'Point', coordinates: [longitude, latitude] },
            metadata: { resultsCount: properties.length, radius: radiusKm },
          })
          .catch((e) => this.logger.error('Interaction track failed', e));
      }

      return properties as unknown as Property[];
    } catch (error) {
      this.logger.error('Error finding nearby properties:', error);
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // FIND ONE 
  // ════════════════════════════════════════════════════════════════════════════

  /** Same as findOne (same visibility rules), found by the listing's URL slug */
  async findBySlug(slug: string, user?: User): Promise<Property> {
    if (typeof slug !== 'string' || !/^[a-z0-9-]{1,200}$/i.test(slug)) {
      throw new NotFoundException('Property not found');
    }
    const hit = await this.propertyModel.findOne({ slug: slug.toLowerCase() }).select('_id').lean().exec();
    if (!hit) throw new NotFoundException('Property not found');
    return this.findOne(String((hit as any)._id), user);
  }

  async findOne(id: string, user?: User): Promise<Property> {
  try {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`Invalid property ID format: ${id}`);
    }

    // Counting the view neither delays the page nor can break it
    this.propertyModel.updateOne({ _id: id }, { $inc: { viewsCount: 1 } }).exec()
      .catch((e: any) => this.logger.warn(`View not counted for ${id}: ${e?.message}`));
    const property = await this.propertyModel
      .findById(id)
      .populate('ownerId', 'name email phoneNumber profilePicture')
      .populate('agentId', 'name email phoneNumber profilePicture agency licenseNumber')
      .lean()
      .exec();
    // Views per day, for the host's insights
    this.hostInsights?.recordView(id);

    if (!property) {
      throw new NotFoundException('Property not found');
    }

    // ─── Enforce visibility rules for non-privileged callers ───────────────
    const isOwner = user && (property as any).ownerId?._id?.toString() === user._id.toString();
    const isAgent = user && (property as any).agentId?._id?.toString() === user._id.toString();
    const isAdmin = user?.role === UserRole.ADMIN;

    if (!isOwner && !isAgent && !isAdmin) {
      const isVisible =
        (property as any).isActive === true &&
        (property as any).approvalStatus === ApprovalStatus.APPROVED;

      if (!isVisible) {
        // Same response as "doesn't exist" — don't leak that a hidden property exists
        throw new NotFoundException('Property not found');
      }
    }
    // ─────────────────────────────────────────────────────────────────────

    // Imported iCal links (Airbnb, Booking.com…) are private: anyone holding one can read
    // the host's calendar. Only the owner, agent or an admin gets them.
    if (!isOwner && !isAgent && !isAdmin) {
      delete (property as any).externalCalendars;
      delete (property as any).icalExportToken;
      // Trust & safety: guests talk and pay through HoroHouse, so no phone or email on listings
      delete (property as any).contactPhone;
      delete (property as any).contactWhatsApp;
      delete (property as any).contactEmail;
      for (const who of ['ownerId', 'agentId']) {
        const person = (property as any)[who];
        if (person && typeof person === 'object') {
          delete person.email;
          delete person.phoneNumber;
        }
      }
    }
    return property as unknown as Property;
  } catch (error) {
    this.logger.error(`Error finding property ${id}:`, error);
    throw error;
  }
}

  // ════════════════════════════════════════════════════════════════════════════
  // UPDATE
  // ════════════════════════════════════════════════════════════════════════════

  async update(id: string, updatePropertyDto: UpdatePropertyDto, user: User): Promise<Property> {
    try {
      // Fetch only the fields we need for the permission check — not the full document
      const property = await this.propertyModel
        .findById(id)
        .select('ownerId agentId title description city type price originalPrice listingType images amenities shortTermAmenities houseRules studentDetails eventHall awaitingHostConfirmation approvalStatus')
        .lean()
        .exec();

      if (!property) throw new NotFoundException('Property not found');

      const isOwnerOrAgent =
        (property as any).ownerId.toString() === user._id.toString() ||
        (property as any).agentId?.toString() === user._id.toString();
      if (user.role !== UserRole.ADMIN && !isOwnerOrAgent) {
        throw new ForbiddenException('You can only update your own properties');
      }

      // Only the create route may set who a listing is for
      delete (updatePropertyDto as any).onBehalfOf;

      // Selling was removed: no listing becomes one for sale, and old ones can't be switched on
      if ((updatePropertyDto.listingType as string) === ListingType.SALE) {
        throw new BadRequestException(SALE_GONE);
      }
      if ((property as any).listingType === ListingType.SALE && updatePropertyDto.isActive === true) {
        throw new BadRequestException(SALE_GONE);
      }
      // Event halls: details cleaned again, and the card price follows the slot prices
      if (updatePropertyDto.eventHall !== undefined) {
        const isHall = (updatePropertyDto.listingType ?? (property as any).listingType) === ListingType.EVENT_HALL;
        if (!isHall) {
          delete updatePropertyDto.eventHall;
        } else {
          const sent = updatePropertyDto.eventHall as any;
          const hall = cleanEventHall({
            ...sent,
            // The website and older apps don't send it: the owner's choice stays
            cancellationPolicy: sent?.cancellationPolicy ?? (property as any).eventHall?.cancellationPolicy,
          });
          (updatePropertyDto as any).eventHall = hall;
          updatePropertyDto.price = hallFromPrice(hall);
          updatePropertyDto.pricingUnit = PricingUnit.DAILY;
          (updatePropertyDto as any).type = PropertyType.EVENT_HALL;
        }
      }

      if (updatePropertyDto.amenities) updatePropertyDto.amenities = cleanAmenities(updatePropertyDto.amenities);

      const isAdmin = user.role === UserRole.ADMIN;
      // Verified and featured are HoroHouse's to give (PATCH :id/verify and :id/feature)
      if (!isAdmin) {
        delete (updatePropertyDto as any).isVerified;
        delete (updatePropertyDto as any).isFeatured;
      }
      // A refused listing that its owner fixes goes back to HoroHouse to be checked again,
      // and the old reason goes (the app shows "Waiting for approval" instead)
      const resubmit = !isAdmin && (property as any).approvalStatus === ApprovalStatus.REJECTED;

      // Set up by the team: only its owner can put it online, and doing so is their confirmation
      if ((property as any).awaitingHostConfirmation && updatePropertyDto.isActive === true) {
        if (!isOwnerOrAgent) {
          throw new BadRequestException('This listing is waiting for its host to check it and publish it');
        }
        (updatePropertyDto as any).awaitingHostConfirmation = false;
        (updatePropertyDto as any).hostConfirmedAt = new Date();
      }

      if (
        updatePropertyDto.latitude !== undefined &&
        updatePropertyDto.longitude !== undefined
      ) {
        if (!this.isValidCoordinate(updatePropertyDto.latitude, updatePropertyDto.longitude)) {
          throw new BadRequestException('Invalid coordinates provided');
        }
        this.assertListingLocation(updatePropertyDto.latitude, updatePropertyDto.longitude);
        (updatePropertyDto as any).country = LISTING_COUNTRY;
        (updatePropertyDto as any).location = {
          type: 'Point' as const,
          coordinates: [updatePropertyDto.longitude, updatePropertyDto.latitude],
        };
      }

      if (updatePropertyDto.title || updatePropertyDto.description) {
        updatePropertyDto.keywords = this.generateKeywords({
          title: updatePropertyDto.title || (property as any).title,
          description: updatePropertyDto.description || (property as any).description,
          city: updatePropertyDto.city || (property as any).city,
          type: updatePropertyDto.type || (property as any).type,
        } as any);
      }

      if (typeof updatePropertyDto.city === 'string') {
        // Search matches cities in lower case (create already does this)
        const [lng, lat] = (property as any).location?.coordinates ?? [];
        updatePropertyDto.city = townOf({
          city: updatePropertyDto.city,
          address: updatePropertyDto.address ?? (property as any).address,
          latitude: updatePropertyDto.latitude ?? lat,
          longitude: updatePropertyDto.longitude ?? lng,
        });
      }

      // Short-term → rent / sale would strand guests who already booked
      if (
        updatePropertyDto.listingType !== undefined &&
        updatePropertyDto.listingType !== (property as any).listingType &&
        (property as any).listingType === ListingType.SHORT_TERM
      ) {
        const active = await this.countActiveBookings(id);
        if (active > 0) {
          throw new ConflictException(
            `This listing has ${active} upcoming booking(s). Finish or cancel them before changing the listing type.`,
          );
        }
      }

      // Photos: the update may only reorder, name or drop existing photos. New ones go through
      // the upload route (watermark + Cloudinary); any other URL is refused.
      if (updatePropertyDto.images !== undefined) {
        const current = new Map<string, any>(
          (((property as any).images ?? []) as any[]).map((img) => [String(img.publicId), img]),
        );
        const ordered: any[] = [];
        const seen = new Set<string>();
        for (const img of updatePropertyDto.images ?? []) {
          const pid = String((img as any)?.publicId ?? '');
          const known = current.get(pid);
          if (!known) throw new BadRequestException('Unknown photo in the list. Upload new photos instead.');
          if (seen.has(pid)) continue;
          seen.add(pid);
          ordered.push(withCaption(known, img));
        }
        updatePropertyDto.images = ordered;
      }

      // Automatically track price discount / crossed-out original price
      if (updatePropertyDto.originalPrice !== undefined) {
        (updatePropertyDto as any).originalPrice = updatePropertyDto.originalPrice;
      } else if (updatePropertyDto.price !== undefined) {
        const currentPrice = Number((property as any).price);
        const currentOriginalPrice = (property as any).originalPrice ? Number((property as any).originalPrice) : null;
        const newPrice = Number(updatePropertyDto.price);

        if (newPrice < currentPrice) {
          // Price decreased: preserve or record previous price as originalPrice
          (updatePropertyDto as any).originalPrice = currentOriginalPrice || currentPrice;
        } else if (currentOriginalPrice && newPrice >= currentOriginalPrice) {
          // Price increased back to or above original price: remove discount
          (updatePropertyDto as any).originalPrice = null;
        }
      }

      const updatedProperty = await this.propertyModel
        // Nested settings are merged field by field. Saving the whole object used to wipe
        // whatever the screen didn't send (e.g. the edit screen erased check-in times,
        // safety items and smoking / party rules).
        .findByIdAndUpdate(
          id,
          resubmit
            ? {
                $set: { ...this.toMergeSet(updatePropertyDto, property), approvalStatus: ApprovalStatus.PENDING },
                $unset: { rejectionReason: '' },
              }
            : { $set: this.toMergeSet(updatePropertyDto, property) },
          { new: true },
        )
        .populate('ownerId', 'name email phoneNumber')
        .populate('agentId', 'name email phoneNumber agency')
        .lean()
        .exec();

      if (!updatedProperty) throw new NotFoundException('Property not found after update');

      // Invalidate relevant caches
      this.cacheInvalidate(`similar_${id}`);
      this.cacheInvalidate('featured_'); this.cacheInvalidate('home_');

      this.logger.log(
        `Property updated: ${id} by user ${user._id}${resubmit ? ' (refused listing sent back for review)' : ''}`,
      );
      // The listings team hears that a refused listing came back: in the app, on the phone,
      // and by email. Never blocks the save.
      if (resubmit) {
        const title = String((updatedProperty as any).title ?? (property as any).title ?? '').trim() || 'A listing';
        const by = String((user as any).name ?? '').trim();
        void this.notifications
          ?.notifyAdmins({
            title: 'Listing sent back for review',
            message: `"${title}" was refused and has been edited${by ? ` by ${by}` : ''}. It's waiting for approval again.`,
            link: '/admin/properties?filter=pending',
            metadata: { kind: 'listing_resubmitted', propertyId: id },
          })
          .catch((e: any) => this.logger.error(`Listing ${id}: resubmission alert failed: ${e?.message}`));
      }
      return updatedProperty as unknown as Property;
    } catch (error) {
      this.logger.error(`Error updating property ${id}:`, error);
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // ADMIN METHODS
  // ════════════════════════════════════════════════════════════════════════════

  async getAllPropertiesAdmin(
    filters: {
      approvalStatus?: ApprovalStatus;
      propertyType?: PropertyType;
      listingType?: ListingType;
      city?: string;
      ownerId?: string;
      search?: string;
      /** Only boosted listings */
      featured?: boolean;
    } = {},
    options: PropertySearchOptions = {},
  ): Promise<{ properties: Property[]; total: number; page: number; totalPages: number }> {
    const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
    const skip = (page - 1) * limit;

    const query: any = {};
    if (filters.featured) query.isFeatured = true;
    if (filters.approvalStatus) query.approvalStatus = filters.approvalStatus;
    if (filters.propertyType) query.type = filters.propertyType;
    if (filters.listingType) query.listingType = filters.listingType;
    if (filters.city) query.city = cityRegex(filters.city);
    if (filters.ownerId) query.ownerId = new Types.ObjectId(filters.ownerId);
    if (filters.search) {
      query.$or = [
        { title: { $regex: escapeRegex(filters.search), $options: 'i' } },
        { city: { $regex: escapeRegex(filters.search), $options: 'i' } },
        { address: { $regex: escapeRegex(filters.search), $options: 'i' } },
      ];
    }

    const sort: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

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

    return { properties: properties as unknown as Property[], total, page, totalPages: Math.ceil(total / limit) };
  }

  /** Every listing for the admin's map, whatever its status. Light: one photo, no description or calendar. */
  async getAdminMap(): Promise<{ properties: any[]; total: number }> {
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

  /** Admins, and team members with "listings", but nobody from the team judges their own listing */
  private assertCanReview(property: any, user: User): void {
    if (!hasArea(user, 'listings')) throw new ForbiddenException('You need the "Listings" access for this');
    const mine = [property?.ownerId, property?.agentId].some((x) => x && String(x) === String(user._id));
    if (user.role !== UserRole.ADMIN && mine) throw new ForbiddenException('Someone else on the team has to decide on your own listing');
  }

  /** "Verified" and "featured" are HoroHouse's to give: admins, and team members with "listings" */
  async setBadge(id: string, badge: { isFeatured: boolean } | { isVerified: boolean }, user: User): Promise<Property> {
    const on = Object.values(badge)[0];
    if (typeof on !== 'boolean') throw new BadRequestException('Give true or false');
    const property = await this.propertyModel.findById(id).select('ownerId agentId').lean().exec();
    if (!property) throw new NotFoundException('Property not found');
    this.assertCanReview(property, user);
    const updated = await this.propertyModel.findByIdAndUpdate(id, { $set: badge }, { new: true }).lean().exec();
    this.cacheInvalidate('featured_'); this.cacheInvalidate('home_');
    this.cacheInvalidate('recent_');
    this.logger.log(`Property ${id}: ${JSON.stringify(badge)} by ${user._id}`);
    return updated as unknown as Property;
  }

  async approveProperty(id: string, admin: User): Promise<Property> {
    const property = await this.propertyModel.findById(id).select('ownerId agentId awaitingHostConfirmation').lean().exec();
    if (!property) throw new NotFoundException('Property not found');
    this.assertCanReview(property, admin);
    // Set up by the team: it stays hidden until its host checks it and publishes it
    const forHost = (property as any).awaitingHostConfirmation === true;

    const updated = await this.propertyModel
      .findByIdAndUpdate(
        id,
        { approvalStatus: ApprovalStatus.APPROVED, isActive: !forHost, $unset: { rejectionReason: '' } },
        { new: true },
      )
      .populate('ownerId', 'name email phoneNumber')
      .populate('agentId', 'name email agency')
      .lean()
      .exec();

    this.cacheInvalidate('featured_'); this.cacheInvalidate('home_');
    this.cacheInvalidate('recent_');
    this.logger.log(`Property ${id} approved by admin ${admin._id}`);
    void this.notifyReviewDecision(updated, true, undefined, forHost);
    // A host someone invited published their first listing: reward who invited them
    const ownerId = (updated as any)?.ownerId?._id ?? (updated as any)?.ownerId;
    if (ownerId && !forHost) void this.hostPlans?.onListingApproved(String(ownerId));
    return updated as unknown as Property;
  }

  async rejectProperty(id: string, reason: string | undefined, admin: User): Promise<Property> {
    const property = await this.propertyModel.findById(id).select('ownerId agentId').lean().exec();
    if (!property) throw new NotFoundException('Property not found');
    this.assertCanReview(property, admin);

    const updated = await this.propertyModel
      .findByIdAndUpdate(
        id,
        {
          approvalStatus: ApprovalStatus.REJECTED,
          isActive: false,
          ...(reason ? { rejectionReason: reason } : {}),
        },
        { new: true },
      )
      .populate('ownerId', 'name email phoneNumber')
      .populate('agentId', 'name email agency')
      .lean()
      .exec();

    this.logger.log(`Property ${id} rejected by admin ${admin._id}. Reason: ${reason ?? 'none'}`);
    void this.notifyReviewDecision(updated, false, reason);
    return updated as unknown as Property;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // DELETE
  // ════════════════════════════════════════════════════════════════════════════

  async remove(id: string, user: User): Promise<void> {
    try {
      const property = await this.propertyModel
        .findById(id)
        .select('ownerId')
        .lean()
        .exec();

      if (!property) throw new NotFoundException('Property not found');

      if (
        user.role !== UserRole.ADMIN &&
        (property as any).ownerId.toString() !== user._id.toString()
      ) {
        throw new ForbiddenException('You can only delete your own properties');
      }

      // Deleting a listing with upcoming stays would leave paid guests with nowhere to go
      // and no refund. The host cancels them first (guests are refunded in full).
      const active = await this.countActiveBookings(id);
      if (active > 0) {
        throw new ConflictException(
          `This listing has ${active} upcoming booking(s). Cancel them first — guests get a full refund — then delete the listing.`,
        );
      }

      await this.propertyModel.findByIdAndDelete(id);
      this.cacheInvalidate(`similar_${id}`);
      this.cacheInvalidate('popular_cities'); this.cacheInvalidate('home_');
      this.logger.log(`Property deleted: ${id} by user ${user._id}`);
    } catch (error) {
      this.logger.error(`Error deleting property ${id}:`, error);
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // IMAGE / VIDEO UPLOADS  (unchanged logic, added lean where applicable)
  // ════════════════════════════════════════════════════════════════════════════

  async uploadImages(
  propertyId: string,
  files: { buffer: Buffer; filename?: string }[],
  user: User,
): Promise<Property> {
  const property = await this.propertyModel.findById(propertyId);
  if (!property) throw new NotFoundException('Property not found');
  this.assertCanManage(property, user);

  const uploads = await Promise.all(
    files.map(async (file, index) => {
      // Apply watermark before uploading
      const watermarkedBuffer = await this.watermarkService.applyWatermark(file.buffer);

      const publicId = `property_${propertyId}_${Date.now()}_${index}`;
      const result = await uploadBufferToCloudinary(watermarkedBuffer, {
        publicId,
        folder: 'horohouse/properties/images',
        resourceType: 'image',
        // Already resized and saved in high quality (WatermarkService): stored as-is, no second save
      });
      return { url: result.secure_url, publicId: result.public_id };
    }),
  );
  void warmPhotos(uploads.map((u) => u.url));

  // Added in the database itself: saving the list read before the upload could undo a deletion
  const updated = await this.propertyModel.findByIdAndUpdate(
    property._id,
    { $push: { images: { $each: uploads } } } as any,
    { new: true },
  );
  if (!updated) throw new NotFoundException('Property not found');
  return updated;
}

  async deleteImage(propertyId: string, imagePublicId: string, user: User): Promise<Property> {
    const property = await this.propertyModel.findById(propertyId);
    if (!property) throw new NotFoundException('Property not found');
    this.assertCanManage(property, user);

    // The id arrives URL-encoded (Cloudinary ids contain "/"). Only photos of THIS listing
    // can be deleted — before, any Cloudinary id was accepted, including other hosts' photos.
    const wanted = decodeURIComponent(String(imagePublicId ?? ''));
    // Take only this one off the list, in the database itself, and only then delete the file.
    // The app deletes several at once: saving a whole list read earlier put the others back.
    const updated = await this.propertyModel.findOneAndUpdate(
      { _id: property._id, 'images.publicId': wanted },
      { $pull: { images: { publicId: wanted } } } as any,
      { new: true },
    );
    if (!updated) throw new NotFoundException('Photo not found on this listing');
    await deleteFromCloudinary(wanted, 'image').catch((e: any) =>
      this.logger.warn(`Photo ${wanted} left the listing but not Cloudinary: ${e?.message}`),
    );
    return updated;
  }

  async uploadVideos(
    propertyId: string,
    files: { buffer: Buffer; filename?: string }[],
    user: User,
  ): Promise<Property> {
    const property = await this.propertyModel.findById(propertyId);
    if (!property) throw new NotFoundException('Property not found');
    this.assertCanManage(property, user);

    const uploads = await Promise.all(
      files.map(async (file, index) => {
        const publicId = `property_${propertyId}_video_${Date.now()}_${index}`;
        const result = await uploadBufferToCloudinary(file.buffer, {
          publicId,
          folder: 'horohouse/properties/videos',
          resourceType: 'video',
          transformation: [{ quality: 'auto' }],
        });
        return { url: result.secure_url, publicId: result.public_id };
      }),
    );

    const updated = await this.propertyModel.findByIdAndUpdate(
      property._id,
      { $push: { videos: { $each: uploads } } } as any,
      { new: true },
    );
    if (!updated) throw new NotFoundException('Property not found');
    return updated;
  }

  async deleteVideo(propertyId: string, videoPublicId: string, user: User): Promise<Property> {
    const property = await this.propertyModel.findById(propertyId);
    if (!property) throw new NotFoundException('Property not found');
    this.assertCanManage(property, user);

    const wanted = decodeURIComponent(String(videoPublicId ?? ''));
    // Take only this one off the list, in the database itself, and only then delete the file.
    // The app deletes several at once: saving a whole list read earlier put the others back.
    const updated = await this.propertyModel.findOneAndUpdate(
      { _id: property._id, 'videos.publicId': wanted },
      { $pull: { videos: { publicId: wanted } } } as any,
      { new: true },
    );
    if (!updated) throw new NotFoundException('Video not found on this listing');
    await deleteFromCloudinary(wanted, 'video').catch((e: any) =>
      this.logger.warn(`Video ${wanted} left the listing but not Cloudinary: ${e?.message}`),
    );
    return updated;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // AGGREGATES / CONVENIENCE ENDPOINTS  (all cached)
  // ════════════════════════════════════════════════════════════════════════════

  /**
   * Everything the app's home shows for one kind of listing, in one small answer: on a weak
   * connection each extra request costs seconds. Only what a small card draws, one photo each.
   * The same for everyone, so it's kept a minute.
   */
  async getHome(kind: ListingKindFilter = {}): Promise<HomeLists> {
    const byKind = listingKindQuery(kind);
    const key = `home_${JSON.stringify(byKind)}`;
    return this.shared(key, 60_000, () => {
      const base = { ...this.buildBaseListQuery({}, false), ...byKind };
      const list = (query: any, sort: any, boosts = false) => this.readList(query, { sort, skip: 0, limit: 10 }, boosts);
      const newest = { createdAt: -1 };
      const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      return Promise.all([
        list({ ...base, isFeatured: true }, newest, true),
        list(base, { viewsCount: -1 }),
        list({ ...base, createdAt: { $gte: monthAgo } }, newest),
        list(base, { price: 1 }),
      ]).then(([promoted, popular, fresh, budget]) => ({
        promoted: promoted.map(homeCard), popular: popular.map(homeCard), new: fresh.map(homeCard), budget: budget.map(homeCard),
      }));
    });
  }

  async getMostViewed(limit = 10, kind: ListingKindFilter = {}): Promise<Property[]> {
    const byKind = listingKindQuery(kind);
    const key = `most_viewed_${limit}_${JSON.stringify(byKind)}`;
    const cached = this.cacheGet<Property[]>(key);
    if (cached) return cached;

    const result = await this.propertyModel
      .find({ isActive: true, approvalStatus: ApprovalStatus.APPROVED, availability: PropertyStatus.ACTIVE, ...byKind })
      .select(this.listingProjection())
      .sort({ viewsCount: -1 })
      .limit(limit)
      .populate('ownerId', 'name profilePicture')
      .populate('agentId', 'name profilePicture agency')
      .lean()
      .exec() as unknown as Property[];

    this.cacheSet(key, result, this.CACHE_TTL_MS);
    return result;
  }

  async getRecent(limit = 10): Promise<Property[]> {
    const key = `recent_${limit}`;
    const cached = this.cacheGet<Property[]>(key);
    if (cached) return cached;

    const result = await this.propertyModel
      .find({ isActive: true, approvalStatus: ApprovalStatus.APPROVED, availability: PropertyStatus.ACTIVE })
      .select(this.listingProjection())
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('ownerId', 'name profilePicture')
      .populate('agentId', 'name profilePicture agency')
      .lean()
      .exec() as unknown as Property[];

    this.cacheSet(key, result, this.CACHE_TTL_MS);
    return result;
  }

  async getFeatured(limit = 10): Promise<Property[]> {
    const key = `featured_${limit}`;
    const cached = this.cacheGet<Property[]>(key);
    if (cached) return cached;

    const query = { isActive: true, isFeatured: true, approvalStatus: ApprovalStatus.APPROVED, availability: PropertyStatus.ACTIVE };
    const result = (await this.readList(query, { sort: { createdAt: -1 }, skip: 0, limit }, true)) as unknown as Property[];

    this.cacheSet(key, result, this.FEATURED_TTL_MS);
    return result;
  }

  async getPopularCities(limit = 10, listingType?: ListingType): Promise<Array<{ city: string; count: number }>> {
    const key = `popular_cities_${limit}_${listingType ?? 'all'}`;
    const cached = this.cacheGet<Array<{ city: string; count: number }>>(key);
    if (cached) return cached;

    const result = await this.propertyModel.aggregate([
      {
        $match: {
          isActive: true,
          approvalStatus: ApprovalStatus.APPROVED,
          availability: PropertyStatus.ACTIVE,
          // "12 stays in Kribi" should count stays, not apartments for sale.
          ...(listingType && Object.values(ListingType).includes(listingType) ? { listingType } : {}),
        },
      },
      // One count per city, whatever the capitals or spaces ("Douala", "douala ", "DOUALA");
      // the app also merges accents ("Yaoundé" / "Yaounde")
      { $match: { city: { $type: 'string', $ne: '' } } },
      { $group: { _id: { $toLower: { $trim: { input: '$city' } } }, city: { $first: { $trim: { input: '$city' } } }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: limit },
      { $project: { _id: 0, city: 1, count: 1 } },
    ]);

    this.cacheSet(key, result, this.POPULAR_CITIES_TTL_MS);
    return result;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // SIMILAR PROPERTIES  (parallelised + cached)
  // ════════════════════════════════════════════════════════════════════════════

  async getSimilarProperties(propertyId: string, limit = 6): Promise<Property[]> {
    const cacheKey = `similar_${propertyId}_${limit}`;
    const cached = this.cacheGet<Property[]>(cacheKey);
    if (cached) return cached;

    try {
      if (!Types.ObjectId.isValid(propertyId)) {
        throw new BadRequestException('Invalid property ID format');
      }

      const property = await this.propertyModel
        .findById(propertyId)
        .select('type city price listingType location')
        .lean()
        .exec();

      if (!property) throw new NotFoundException('Property not found');

      const priceMin = (property as any).price * 0.7;
      const priceMax = (property as any).price * 1.3;
      const baseExclude = {
        _id: { $ne: (property as any)._id },
        isActive: true,
        approvalStatus: ApprovalStatus.APPROVED,
        availability: PropertyStatus.ACTIVE,
      };
      const cityFilter = (property as any).city
        ? { city: { $regex: new RegExp(`^${(property as any).city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } }
        : {};
      const listingFilter = (property as any).listingType ? { listingType: (property as any).listingType } : {};
      const typeFilter = (property as any).type ? { type: (property as any).type } : {};
      const priceFilter = { price: { $gte: priceMin, $lte: priceMax } };
      const populate = [
        { path: 'ownerId', select: 'name profilePicture' },
        { path: 'agentId', select: 'name profilePicture agency' },
      ];

      // Run all 4 strategies in PARALLEL — pick whichever return results
      const loc = (property as any).location?.coordinates;
      const hasValidLocation =
        Array.isArray(loc) &&
        loc.length === 2 &&
        loc[0] !== 0 &&
        loc[1] !== 0;

      const [geoResults, strictResults, relaxedResults, fallbackResults] = await Promise.all([
        // Strategy 1: geo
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
            .catch(() => []) // geo index may not exist yet
          : Promise.resolve([]),

        // Strategy 2: city + type + listing + price
        this.propertyModel
          .find({ ...baseExclude, ...cityFilter, ...listingFilter, ...typeFilter, ...priceFilter })
          .select(this.listingProjection())
          .populate(populate)
          .sort({ createdAt: -1 })
          .limit(limit)
          .lean()
          .exec(),

        // Strategy 3: city + type + listing (relaxed price)
        this.propertyModel
          .find({ ...baseExclude, ...cityFilter, ...listingFilter, ...typeFilter })
          .select(this.listingProjection())
          .populate(populate)
          .sort({ createdAt: -1 })
          .limit(limit)
          .lean()
          .exec(),

        // Strategy 4: city + listing only
        this.propertyModel
          .find({ ...baseExclude, ...cityFilter, ...listingFilter })
          .select(this.listingProjection())
          .populate(populate)
          .sort({ createdAt: -1 })
          .limit(limit)
          .lean()
          .exec(),
      ]);

      // Merge results in priority order, deduplicate
      const seen = new Set<string>();
      const merged: any[] = [];

      for (const batch of [geoResults, strictResults, relaxedResults, fallbackResults]) {
        for (const p of batch as any[]) {
          const idStr = p._id.toString();
          if (!seen.has(idStr)) {
            seen.add(idStr);
            merged.push(p);
          }
          if (merged.length >= limit) break;
        }
        if (merged.length >= limit) break;
      }

      const result = merged.slice(0, limit) as unknown as Property[];
      this.cacheSet(cacheKey, result, this.CACHE_TTL_MS);
      return result;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      this.logger.error(`Error finding similar properties for ${propertyId}:`, error);
      return [];
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // USER FAVORITES
  // ════════════════════════════════════════════════════════════════════════════

  async getUserFavorites(
    userId: string,
    options: PropertySearchOptions = {},
  ): Promise<{ properties: any[]; total: number; page: number; totalPages: number }> {
    try {
      const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
      const skip = (page - 1) * limit;

      const userDoc = await this.userModel.findById(userId).select('favorites').lean().exec();
      if (!userDoc) throw new NotFoundException('User not found');

      const favoriteIds: Types.ObjectId[] = (userDoc.favorites as any[]) || [];
      const total = favoriteIds.length;
      if (total === 0) return { properties: [], total: 0, page, totalPages: 0 };

      const sort: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

      const properties = await this.propertyModel
        .find({ _id: { $in: favoriteIds }, isActive: true, approvalStatus: ApprovalStatus.APPROVED })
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
    } catch (error) {
      this.logger.error(`Error getting user favorites for ${userId}:`, error);
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // MY PROPERTIES
  // ════════════════════════════════════════════════════════════════════════════

  /**
   * Host-wide auto-approve switch. On: guests booking any of this host's short stays are
   * confirmed straight away (Instant Book, guest pays within 30 min). Off: every booking
   * is a request the host approves. It sets isInstantBookable on each short-stay listing,
   * which is what BookingsService.create reads, and keeps hostProfile.instantBookEnabled
   * (shown on the public host profile) in step. Listings can still be changed one by one.
   */
  async setAutoApproveForHost(userId: string, enabled: boolean): Promise<{ enabled: boolean; updated: number }> {
    if (!Types.ObjectId.isValid(userId)) throw new BadRequestException('Invalid user ID');
    const userObjectId = new Types.ObjectId(userId);
    const set: Record<string, any> = { isInstantBookable: enabled };
    // Turning it off also drops the "verified guests only" rule, which only applies to Instant Book.
    if (!enabled) set.instantBookRequiresVerifiedGuest = false;
    const res = await this.propertyModel.updateMany(
      { $or: [{ ownerId: userObjectId }, { agentId: userObjectId }], listingType: ListingType.SHORT_TERM },
      { $set: set },
    );
    await this.userModel.updateOne({ _id: userObjectId }, { $set: { 'hostProfile.instantBookEnabled': enabled } });
    this.logger.log(`Auto-approve ${enabled ? 'on' : 'off'} for host ${userId} (${res.modifiedCount} listing(s))`);
    return { enabled, updated: res.modifiedCount ?? 0 };
  }

  async getMyProperties(
    filters: PropertySearchFilters = {},
    options: PropertySearchOptions = {},
    userId: string,
  ): Promise<{ properties: Property[]; total: number; page: number; totalPages: number }> {
    try {
      const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc', includeInactive = true } = options;
      const skip = (page - 1) * limit;
      const userObjectId = new Types.ObjectId(userId);
      const query: any = {
        $or: [{ ownerId: userObjectId }, { agentId: userObjectId }],
      };

      if (!includeInactive) {
        query.isActive = true;
        query.availability = PropertyStatus.ACTIVE;
      }

      if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
        query.price = {};
        if (filters.minPrice !== undefined) query.price.$gte = filters.minPrice;
        if (filters.maxPrice !== undefined) query.price.$lte = filters.maxPrice;
      }
      if (filters.propertyType) query.type = filters.propertyType;
      if (filters.listingType) query.listingType = filters.listingType;
      if (filters.city) query.city = cityRegex(filters.city);
      if (filters.bedrooms) query['amenities.bedrooms'] = { $gte: filters.bedrooms };
      if (filters.bathrooms) query['amenities.bathrooms'] = { $gte: filters.bathrooms };
      if (filters.amenities?.length) {
        query.$and = filters.amenities.map((a) => ({ [`amenities.${a}`]: true }));
      }

      const sort: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

      const [properties, total] = await Promise.all([
        this.propertyModel
          .find(query)
          // The owner also sees why it was not approved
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
        properties: properties as unknown as Property[],
        total,
        page,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error) {
      this.logger.error(`Error getting user properties for ${userId}:`, error);
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // GEOCODING
  // ════════════════════════════════════════════════════════════════════════════

  async geocodeAddress(
    address: string,
    city?: string,
    country?: string,
  ): Promise<{ latitude: number; longitude: number } | null> {
    try {
      const query = [address, city, country].filter(Boolean).join(', ');
      const response = await axios.get('https://nominatim.openstreetmap.org/search', {
        params: { q: query, format: 'json', limit: 1 },
        headers: { 'User-Agent': 'HoroHouse-Backend/1.0' },
        timeout: 5000, // ← prevent hanging geocode requests
      });

      if (response.data?.length > 0) {
        return {
          latitude: parseFloat(response.data[0].lat),
          longitude: parseFloat(response.data[0].lon),
        };
      }

      this.logger.warn(`Geocoding returned no results for: ${query}`);
      return null;
    } catch (error) {
      this.logger.error('Geocoding failed:', error);
      return null;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // TEXT SEARCH
  // ════════════════════════════════════════════════════════════════════════════

  async searchByText(
    searchText: string,
    filters: PropertySearchFilters = {},
    options: PropertySearchOptions = {},
    user?: User,
  ) {
    try {
      const query: any = {
        $text: { $search: searchText },
        isActive: true,
        approvalStatus: ApprovalStatus.APPROVED,
        availability: PropertyStatus.ACTIVE,
        ...this.buildFilterQuery(filters),
      };

      const { page = 1, limit = 20, sortBy = 'score' } = options;
      const skip = (page - 1) * limit;
      const sort: any =
        sortBy === 'score'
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
            activityType: ActivityType.SEARCH,
            searchQuery: searchText,
            searchFilters: filters,
            resultsCount: total,
          })
          .catch((e) => this.logger.error('History log failed', e));
      }

      return { properties, total, page, totalPages: Math.ceil(total / limit) };
    } catch (error) {
      this.logger.error('Text search failed:', error);
      throw error;
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // SHORT-TERM LISTINGS
  // ════════════════════════════════════════════════════════════════════════════

  async getShortTermListings(
    filters: {
      city?: string;
      minPrice?: number;
      maxPrice?: number;
      propertyType?: PropertyType;
      isInstantBookable?: boolean;
      minGuests?: number;
      cancellationPolicy?: CancellationPolicy;
      pricingUnit?: PricingUnit;
      checkIn?: Date;
      checkOut?: Date;
      flexDays?: number;
      latitude?: number;
      longitude?: number;
      radius?: number;
    } = {},
    options: { page?: number; limit?: number; sortBy?: string; sortOrder?: 'asc' | 'desc' } = {},
  ): Promise<{ properties: Property[]; total: number; page: number; totalPages: number }> {
    const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
    const skip = (page - 1) * limit;

    const query: any = {
      listingType: ListingType.SHORT_TERM,
      isActive: true,
      approvalStatus: ApprovalStatus.APPROVED,
      availability: PropertyStatus.ACTIVE,
    };

    if (filters.city) query.city = cityRegex(filters.city);
    if (filters.propertyType) query.type = filters.propertyType;
    if (filters.pricingUnit) query.pricingUnit = filters.pricingUnit;
    if (filters.cancellationPolicy) query.cancellationPolicy = filters.cancellationPolicy;
    if (filters.isInstantBookable !== undefined) query.isInstantBookable = filters.isInstantBookable;
    if (filters.minGuests) query['shortTermAmenities.maxGuests'] = { $gte: filters.minGuests };
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      query.price = {};
      if (filters.minPrice !== undefined) query.price.$gte = filters.minPrice;
      if (filters.maxPrice !== undefined) query.price.$lte = filters.maxPrice;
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

    const sort: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [properties, total] = await Promise.all([
      this.readList(query, { sort, skip, limit }, usualOrder(sortBy, sortOrder)),
      this.propertyModel.countDocuments(query),
    ]);

    await this.attachDateQuotes(properties as any[], filters);

    return { properties: properties as unknown as Property[], total, page, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Date searches leave out listings that can't take the stay. With flexible dates, a
   * listing stays in if at least one of the moved stays is free.
   */
  private async applyDateFilter(
    query: any,
    filters: { checkIn?: Date; checkOut?: Date; flexDays?: number },
  ): Promise<void> {
    if (!filters.checkIn || !filters.checkOut) return;
    if (!filters.flexDays) {
      const bookedIds = await this.getBookedPropertyIds(filters.checkIn, filters.checkOut);
      if (bookedIds.length > 0) query._id = { $nin: bookedIds };
      Object.assign(query, this.notHostBlockedFilter(filters.checkIn, filters.checkOut));
      return;
    }
    const windows = stayWindows(filters.checkIn, filters.checkOut, filters.flexDays);
    const booked = bookedIdsPerWindow(windows, await this.getBookingsAcross(windows));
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

  /**
   * The price of the stay on each card. With flexible dates, each listing is priced for
   * the closest stay it can actually take, and its quote says which dates those are.
   */
  private async attachDateQuotes(
    properties: any[],
    filters: { checkIn?: Date; checkOut?: Date; flexDays?: number; minGuests?: number },
  ): Promise<void> {
    if (!filters.checkIn || !filters.checkOut || !properties.length) return;
    if (!filters.flexDays) {
      await this.attachStayQuotes(properties, filters.checkIn, filters.checkOut, filters.minGuests);
      return;
    }
    const windows = stayWindows(filters.checkIn, filters.checkOut, filters.flexDays);
    const ids = properties.map((p) => p._id);
    const [bookings, blocks] = await Promise.all([
      this.getBookingsAcross(windows, ids),
      this.propertyModel.find({ _id: { $in: ids } }).select('unavailableDates').lean().exec(),
    ]);
    const blocksById = new Map(blocks.map((p: any) => [String(p._id), p.unavailableDates ?? []]));

    const byWindow = new Map<StayWindow, any[]>();
    for (const card of properties) {
      const open = firstOpenWindow(
        windows,
        bookings.filter((b) => String(b.propertyId) === String(card._id)),
        blocksById.get(String(card._id)) ?? [],
      );
      if (!open) continue;
      byWindow.set(open, [...(byWindow.get(open) ?? []), card]);
    }
    await Promise.all([...byWindow].map(([window, cards]) =>
      this.attachStayQuotes(cards, window.checkIn, window.checkOut, filters.minGuests)));
  }

  /**
   * Date searches: put the price of the stay on each short-term card, with the same
   * rules BookingsService charges (custom price per date → weekend price for Friday and
   * Saturday nights → base price; the largest qualifying discount; cleaning fee).
   * Hotels are skipped: they're priced per room type, so their card keeps "from".
   */
  private async attachStayQuotes(properties: any[], checkIn: Date, checkOut: Date, guests?: number): Promise<void> {
    const start = new Date(Date.UTC(checkIn.getUTCFullYear(), checkIn.getUTCMonth(), checkIn.getUTCDate()));
    const nights = Math.round((checkOut.getTime() - start.getTime()) / 86_400_000);
    if (!(nights > 0) || nights > 365) return;

    const HOTEL = new Set(['hotel', 'motel', 'hostel', 'resort', 'guesthouse']);
    const ids = properties
      .filter((p) => p?.listingType === ListingType.SHORT_TERM && !HOTEL.has(String(p?.type)))
      .map((p) => p._id);
    if (!ids.length) return;

    const pricing = await this.propertyModel
      .find({ _id: { $in: ids } })
      .select('price weekendPrice priceOverrides cleaningFee minNights maxNights weeklyDiscountPercent monthlyDiscountPercent customDiscountNights customDiscountPercent guestsIncluded extraGuestFee')
      .lean()
      .exec();
    const byId = new Map(pricing.map((p: any) => [String(p._id), p]));

    for (const card of properties) {
      const p: any = byId.get(String(card._id));
      if (!p) continue;
      const base = Number(p.price ?? 0);
      const weekend = Number(p.weekendPrice || 0);
      const overrides: Record<string, number> = p.priceOverrides ?? {};
      let nightsTotal = 0;
      const d = new Date(start);
      for (let i = 0; i < nights; i++) {
        const override = Number(overrides[d.toISOString().slice(0, 10)] || 0);
        const day = d.getUTCDay();
        nightsTotal += override > 0 ? override : weekend > 0 && (day === 5 || day === 6) ? weekend : base;
        d.setUTCDate(d.getUTCDate() + 1);
      }
      // Extra-guest fee for the number of guests searched (same rule as BookingsService)
      const included = Number(p.guestsIncluded) || 0;
      const fee = Number(p.extraGuestFee) || 0;
      if (guests && included > 0 && fee > 0) nightsTotal += Math.max(0, guests - included) * fee * nights;
      let pct = 0;
      if (nights >= 28 && Number(p.monthlyDiscountPercent) > 0) pct = Math.max(pct, Number(p.monthlyDiscountPercent));
      if (nights >= 7 && Number(p.weeklyDiscountPercent) > 0) pct = Math.max(pct, Number(p.weeklyDiscountPercent));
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

  // ════════════════════════════════════════════════════════════════════════════
  // BLOCK / UNBLOCK DATES
  // ════════════════════════════════════════════════════════════════════════════

  async blockDates(propertyId: string, dto: BlockDatesDto, user: User): Promise<Property> {
    const property = await this.propertyModel.findById(propertyId);
    if (!property) throw new NotFoundException('Property not found');
    await this.assertCanManageCalendar(property, user);

    if (property.listingType !== ListingType.SHORT_TERM) {
      throw new BadRequestException('Date blocking is only available for short-term listings');
    }

    const newRanges = dto.ranges.map((r) => {
      const from = new Date(r.from);
      const to = new Date(r.to);
      if (isNaN(from.getTime()) || isNaN(to.getTime())) {
        throw new BadRequestException(`Invalid date range: ${r.from} → ${r.to}`);
      }
      if (to < from) {
        throw new BadRequestException(`"to" must be after or equal to "from" in range: ${r.from} → ${r.to}`);
      }
      // The end is exclusive (the morning after the last blocked night). Older apps sent the
      // same day twice for one night, which covered nothing: that night stayed bookable.
      return { from, to: to.getTime() === from.getTime() ? new Date(from.getTime() + 86_400_000) : to, reason: r.reason };
    });

    // A block made here that starts the same day is made longer. It used to be skipped without
    // a word, so a host who blocked more nights was told it worked and they stayed bookable.
    const own = new Set<string>(
      ((property as any).unavailableDates ?? []).filter((r: any) => r.source !== 'ical').map((r: any) => r.from.toISOString()),
    );
    const toAdd = newRanges.filter((r) => !own.has(r.from.toISOString()));
    for (const r of newRanges.filter((x) => own.has(x.from.toISOString()))) {
      await this.propertyModel
        .updateOne(
          { _id: propertyId },
          { $max: { 'unavailableDates.$[block].to': r.to } },
          { arrayFilters: [{ 'block.from': r.from, 'block.source': { $ne: 'ical' } }] },
        )
        .exec();
    }

    const updated = await this.propertyModel
      .findByIdAndUpdate(propertyId, { $push: { unavailableDates: { $each: toAdd } } }, { new: true })
      .lean()
      .exec();

    this.logger.log(`Blocked ${toAdd.length} date range(s) on property ${propertyId}`);
    return updated as unknown as Property;
  }

  async unblockDates(propertyId: string, dto: UnblockDatesDto, user: User): Promise<Property> {
    const property = await this.propertyModel.findById(propertyId).select('ownerId agentId listingType').lean().exec();
    if (!property) throw new NotFoundException('Property not found');
    await this.assertCanManageCalendar(property as unknown as Property, user);

    const fromDatesToRemove = dto.fromDates.map((d) => {
      const parsed = new Date(d);
      if (isNaN(parsed.getTime())) throw new BadRequestException(`Invalid date: ${d}`);
      return parsed;
    });

    const updated = await this.propertyModel
      .findByIdAndUpdate(
        propertyId,
        // Nights imported from another platform are changed there
        { $pull: { unavailableDates: { from: { $in: fromDatesToRemove }, source: { $ne: 'ical' } } } },
        { new: true },
      )
      .lean()
      .exec();

    this.logger.log(`Unblocked ${fromDatesToRemove.length} date range(s) on property ${propertyId}`);
    return updated as unknown as Property;
  }

  async getBlockedDates(propertyId: string): Promise<{ unavailableDates: any[] }> {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');

    const property = await this.propertyModel
      .findById(propertyId)
      .select('unavailableDates listingType')
      .lean()
      .exec();

    if (!property) throw new NotFoundException('Property not found');
    // Public route: dates and where they came from (manual / imported), not the host's notes.
    return {
      unavailableDates: ((property as any).unavailableDates ?? []).map((r: any) => ({
        from: r.from,
        to: r.to,
        source: r.source ?? 'manual',
      })),
    };
  }

  // ════════════════════════════════════════════════════════════════════════════
  // HOST CALENDAR SETTINGS & SYNC
  // ════════════════════════════════════════════════════════════════════════════

  async getCalendarSettings(propertyId: string, user: User) {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');
    const property = await this.propertyModel.findById(propertyId).exec();
    if (!property) throw new NotFoundException('Property not found');
    await this.assertCanManageCalendar(property, user);

    const baseUrl = (process.env.API_URL || process.env.BACKEND_URL || 'https://horohouse.com/api').replace(/\/+$/, '');
    let token = (property as any).icalExportToken as string | undefined;
    if (!token) {
      token = randomBytes(24).toString('hex');
      await this.propertyModel.updateOne({ _id: property._id, icalExportToken: { $exists: false } }, { $set: { icalExportToken: token } });
      const fresh = await this.propertyModel.findById(property._id).select('icalExportToken').lean().exec();
      token = (fresh as any)?.icalExportToken ?? token;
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
      // There was no route behind the old …/:id/calendar.ics link, so exports never worked.
      exportUrl: `${baseUrl}/properties/ical/${token}.ics`,
    };
  }

  async updateCalendarSettings(propertyId: string, dto: UpdateCalendarSettingsDto, user: User) {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');
    const property = await this.propertyModel.findById(propertyId).exec();
    if (!property) throw new NotFoundException('Property not found');
    await this.assertCanManageCalendar(property, user);

    const update: any = {};
    if (dto.basePrice !== undefined) update.price = dto.basePrice;
    if (dto.weekendPrice !== undefined) update.weekendPrice = dto.weekendPrice;
    if (dto.minNights !== undefined) update.minNights = dto.minNights;
    if (dto.maxNights !== undefined) update.maxNights = dto.maxNights;
    if (dto.noticeDays !== undefined) update.noticeDays = dto.noticeDays;
    if (dto.windowMonths !== undefined) update.windowMonths = dto.windowMonths;

    await this.propertyModel.findByIdAndUpdate(propertyId, { $set: update }, { new: true }).exec();
    this.cacheInvalidate(`property_${propertyId}`);
    this.cacheInvalidate(`similar_${propertyId}`);
    this.cacheInvalidate('featured_'); this.cacheInvalidate('home_');
    this.cacheInvalidate('recent_');
    return this.getCalendarSettings(propertyId, user);
  }

  async setCalendarPrices(propertyId: string, dto: SetCalendarPricesDto, user: User) {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');
    const property = await this.propertyModel.findById(propertyId).exec();
    if (!property) throw new NotFoundException('Property not found');
    await this.assertCanManageCalendar(property, user);

    const start = new Date(dto.from);
    const end = new Date(dto.to);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
      throw new BadRequestException('Invalid date range');
    }

    const priceOverrides = { ...((property as any).priceOverrides || {}) };
    const cur = new Date(start);
    while (cur <= end) {
      const key = cur.toISOString().split('T')[0];
      if (dto.price === null || dto.price === undefined) {
        delete priceOverrides[key];
      } else {
        priceOverrides[key] = dto.price;
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }

    await this.propertyModel.findByIdAndUpdate(
      propertyId,
      { $set: { priceOverrides } },
      { new: true },
    ).exec();

    return { priceOverrides };
  }

  async addExternalCalendar(propertyId: string, dto: AddExternalCalendarDto, user: User) {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');
    const property = await this.propertyModel.findById(propertyId).exec();
    if (!property) throw new NotFoundException('Property not found');
    await this.assertCanManageCalendar(property, user);

    const existing = ((property as any).externalCalendars ?? []) as any[];
    if (existing.length >= MAX_EXTERNAL_CALENDARS) {
      throw new BadRequestException(`You can connect up to ${MAX_EXTERNAL_CALENDARS} calendars`);
    }
    const url = normalizeIcalUrl(dto.url);
    await assertSafeIcalUrl(url);
    if (existing.some((c) => c.url === url)) {
      throw new BadRequestException('This calendar is already connected');
    }

    const newCalendar = {
      id: new Types.ObjectId().toString(),
      name: dto.name.trim(),
      url,
      lastSyncedAt: null,
      lastSyncError: null,
      lastSyncedCount: 0,
    };

    await this.propertyModel.findByIdAndUpdate(
      propertyId,
      { $push: { externalCalendars: newCalendar } },
      { new: true },
    ).exec();

    // Import right away so the host sees the nights blocked. (It used to only save the
    // link — nothing ever read it, so double bookings with other platforms stayed possible.)
    const result = await this.syncExternalCalendar(propertyId, newCalendar.id);
    return { ...newCalendar, ...result };
  }

  /**
   * Re-reads one external calendar and replaces the nights it blocks.
   * Never throws for a bad feed: the error is stored on the calendar so the host sees it.
   */
  async syncExternalCalendar(
    propertyId: string,
    calendarId: string,
  ): Promise<{ lastSyncedAt: Date | null; lastSyncError: string | null; lastSyncedCount: number }> {
    const property = await this.propertyModel.findById(propertyId).select('externalCalendars').lean().exec();
    const cal = ((property as any)?.externalCalendars ?? []).find((c: any) => c.id === calendarId);
    if (!cal) throw new NotFoundException('Calendar not found');

    try {
      const ranges = parseIcalRanges(await fetchIcal(cal.url)).slice(0, 1000);
      const now = new Date();
      // Drop this calendar's previous import, then add the fresh one.
      await this.propertyModel.updateOne(
        { _id: propertyId },
        { $pull: { unavailableDates: { source: 'ical', calendarId } } },
      );
      await this.propertyModel.updateOne(
        { _id: propertyId, 'externalCalendars.id': calendarId },
        {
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
        },
      );
      this.logger.log(`iCal import ${calendarId} on ${propertyId}: ${ranges.length} range(s)`);
      return { lastSyncedAt: now, lastSyncError: null, lastSyncedCount: ranges.length };
    } catch (err: any) {
      // Keep the last good import: a feed that's down for an hour shouldn't unblock nights.
      const message = String(err?.response?.message ?? err?.message ?? 'Sync failed').slice(0, 200);
      await this.propertyModel.updateOne(
        { _id: propertyId, 'externalCalendars.id': calendarId },
        { $set: { 'externalCalendars.$.lastSyncError': message } },
      );
      this.logger.warn(`iCal import ${calendarId} on ${propertyId} failed: ${message}`);
      return { lastSyncedAt: cal.lastSyncedAt ?? null, lastSyncError: message, lastSyncedCount: cal.lastSyncedCount ?? 0 };
    }
  }

  /** Host taps "Sync now". */
  async syncExternalCalendarForHost(propertyId: string, calendarId: string, user: User) {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');
    const property = await this.propertyModel.findById(propertyId).exec();
    if (!property) throw new NotFoundException('Property not found');
    await this.assertCanManageCalendar(property, user);
    return this.syncExternalCalendar(propertyId, calendarId);
  }

  /** Every connected calendar, a few at a time. Called by PropertyCalendarScheduler. */
  async syncAllExternalCalendars(): Promise<number> {
    const properties = await this.propertyModel
      .find({ 'externalCalendars.0': { $exists: true } })
      .select('_id externalCalendars.id')
      .lean()
      .exec();
    let synced = 0;
    for (const p of properties as any[]) {
      for (const cal of p.externalCalendars ?? []) {
        await this.syncExternalCalendar(String(p._id), cal.id);
        synced++;
      }
    }
    return synced;
  }

  /**
   * The export feed other platforms read: nights booked on HoroHouse plus nights the
   * host blocked by hand. Imported nights are left out so two platforms don't keep
   * echoing each other's blocks back. Guest names are never included.
   */
  async getIcalFeed(token: string): Promise<string> {
    if (!/^[a-f0-9]{48}$/.test(token)) throw new NotFoundException('Calendar not found');
    const property = await this.propertyModel
      .findOne({ icalExportToken: token })
      .select('_id title unavailableDates')
      .lean()
      .exec();
    if (!property) throw new NotFoundException('Calendar not found');

    const since = new Date(Date.now() - 30 * 86_400_000);
    const now = new Date();
    let bookings: any[] = [];
    try {
      const bookingModel = (this.propertyModel.db as any).model('Booking');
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
    } catch {
      this.logger.warn('Booking model not available — exporting blocked dates only');
    }

    const events = [
      ...bookings.map((b) => ({ uid: `booking-${b._id}`, from: new Date(b.checkIn), to: new Date(b.checkOut), summary: 'Reserved (HoroHouse)' })),
      ...(((property as any).unavailableDates ?? []) as any[])
        .filter((r) => (r.source ?? 'manual') !== 'ical' && new Date(r.to) >= since)
        .map((r, i) => ({ uid: `block-${property._id}-${new Date(r.from).getTime()}-${i}`, from: new Date(r.from), to: new Date(r.to), summary: 'Not available' })),
    ];
    return buildIcalFeed(`HoroHouse · ${(property as any).title ?? 'Listing'}`, events);
  }

  async removeExternalCalendar(propertyId: string, calendarId: string, user: User) {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');
    const property = await this.propertyModel.findById(propertyId).exec();
    if (!property) throw new NotFoundException('Property not found');
    await this.assertCanManageCalendar(property, user);

    // The app says "Nights imported from it will be unblocked" — this now does it.
    await this.propertyModel.findByIdAndUpdate(
      propertyId,
      { $pull: { externalCalendars: { id: calendarId }, unavailableDates: { source: 'ical', calendarId } } },
      { new: true },
    ).exec();

    return { success: true };
  }

  async getShortTermById(propertyId: string): Promise<any> {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');

    const property = await this.propertyModel
      .findOne({
        _id: new Types.ObjectId(propertyId),
        listingType: ListingType.SHORT_TERM,
        isActive: true,
        approvalStatus: ApprovalStatus.APPROVED,
      })
      .populate('ownerId', 'name profilePicture')
      .populate('agentId', 'name profilePicture agency')
      .lean()
      .exec();

    if (!property) throw new NotFoundException('Short-term property not found');
    // Public route: the host's imported iCal links and export token stay private.
    delete (property as any).externalCalendars;
    delete (property as any).icalExportToken;
    delete (property as any).contactPhone;
    delete (property as any).contactWhatsApp;
    delete (property as any).contactEmail;

    return {
      ...property,
      shortTermSummary: {
        pricePerNight: (property as any).pricingUnit === 'nightly' ? (property as any).price : null,
        pricingUnit: (property as any).pricingUnit,
        minNights: (property as any).minNights,
        maxNights: (property as any).maxNights,
        cleaningFee: (property as any).cleaningFee,
        isInstantBookable: (property as any).isInstantBookable,
        cancellationPolicy: (property as any).cancellationPolicy,
        checkInTime: (property as any).shortTermAmenities?.checkInTime,
        checkOutTime: (property as any).shortTermAmenities?.checkOutTime,
        maxGuests: (property as any).shortTermAmenities?.maxGuests,
        advanceNoticeDays: (property as any).advanceNoticeDays,
        bookingWindowDays: (property as any).bookingWindowDays,
        // What the host calendar actually edits (the booking checks use these first)
        noticeDays: (property as any).noticeDays ?? 0,
        windowMonths: (property as any).windowMonths ?? 12,
        weekendPrice: (property as any).weekendPrice ?? null,
      },
    };
  }

  async trackTourView(propertyId: string): Promise<void> {
    if (!Types.ObjectId.isValid(propertyId)) return;
    await this.propertyModel.findByIdAndUpdate(propertyId, { $inc: { tourViews: 1 } }).exec();
  }

  // ════════════════════════════════════════════════════════════════════════════
  // PRIVATE HELPERS
  // ════════════════════════════════════════════════════════════════════════════

  /**
   * Sparse field projection for list endpoints — avoids pulling large text blobs
   * (description, keywords) on every card render.
   */
  private listingProjection() {
    return {
      title: 1,
      slug: 1,
      // Cards only show the start: the full text comes with the listing itself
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
      // Enough for a card's photo swipe; the listing page loads them all
      images: { $slice: 10 },
      amenities: 1,
      shortTermAmenities: 1,
      isInstantBookable: 1,
      cancellationPolicy: 1,
      isFeatured: 1,
      isVerified: 1,
      isStudentFriendly: 1,
      viewsCount: 1,
      // Set up by the team and waiting for its host (the host's Homes tab shows a card)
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
      // Long-term / landlord fields
      area: 1,
      floorNumber: 1,
      totalFloors: 1,
      depositAmount: 1,
      maintenanceFee: 1,
      yearBuilt: 1,
      pricePerSqm: 1,
    };
  }

  /**
   * Builds the standard query object for the public listing feed.
   */
  private buildBaseListQuery(filters: PropertySearchFilters, includeInactive: boolean): any {
    const query: any = {};

    if (!includeInactive) {
      query.isActive = true;
      query.approvalStatus = ApprovalStatus.APPROVED;
      query.availability = PropertyStatus.ACTIVE;
    }

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      query.price = {};
      if (filters.minPrice !== undefined) query.price.$gte = filters.minPrice;
      if (filters.maxPrice !== undefined) query.price.$lte = filters.maxPrice;
    }
    if (filters.propertyType) query.type = filters.propertyType;
    if (filters.listingType) query.listingType = filters.listingType;
    if (filters.city) query.city = cityRegex(filters.city);
    if (filters.neighborhood) query.neighborhood = new RegExp(escapeRegex(filters.neighborhood.trim()), 'i');
    if (filters.bedrooms) query['amenities.bedrooms'] = { $gte: filters.bedrooms };
    if (filters.bathrooms) query['amenities.bathrooms'] = { $gte: filters.bathrooms };
    if (filters.furnished !== undefined) query['amenities.furnished'] = filters.furnished;
    // The app's student mode and "Promoted" sections send these; they were ignored,
    // so student mode listed everything and "Promoted" showed ordinary listings.
    if (filters.isStudentFriendly) query.isStudentFriendly = true;
    if (filters.isFeatured) query.isFeatured = true;
    if (filters.amenities?.length) {
      query.$and = filters.amenities.map((a) => ({ [`amenities.${a}`]: true }));
    }
    if (filters.isInstantBookable !== undefined) query.isInstantBookable = filters.isInstantBookable;
    if (filters.pricingUnit) query.pricingUnit = filters.pricingUnit;
    if (filters.cancellationPolicy) query.cancellationPolicy = filters.cancellationPolicy;
    if (filters.minGuests) query['shortTermAmenities.maxGuests'] = { $gte: filters.minGuests };

    // Area filters (rent / sale listings)
    if (filters.minArea !== undefined || filters.maxArea !== undefined) {
      query.area = {};
      if (filters.minArea !== undefined) query.area.$gte = filters.minArea;
      if (filters.maxArea !== undefined) query.area.$lte = filters.maxArea;
    }

    // Geospatial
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

  private buildFilterQuery(filters: PropertySearchFilters): any {
    const query: any = {};
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      query.price = {};
      if (filters.minPrice !== undefined) query.price.$gte = filters.minPrice;
      if (filters.maxPrice !== undefined) query.price.$lte = filters.maxPrice;
    }
    if (filters.propertyType) query.type = filters.propertyType;
    if (filters.listingType) query.listingType = filters.listingType;
    if (filters.city) query.city = cityRegex(filters.city);
    if (filters.bedrooms) query['amenities.bedrooms'] = { $gte: filters.bedrooms };
    if (filters.bathrooms) query['amenities.bathrooms'] = { $gte: filters.bathrooms };
    return query;
  }

  /**
   * Fire-and-forget analytics helper — response is never blocked.
   */
  private fireAnalytics(user: User, filters: PropertySearchFilters, total: number): void {
    this.historyService
      .logActivity({
        userId: user._id,
        activityType: ActivityType.SEARCH,
        searchQuery: JSON.stringify(filters),
        searchFilters: filters,
        resultsCount: total,
        userLocation:
          filters.latitude && filters.longitude
            ? { type: 'Point', coordinates: [filters.longitude, filters.latitude] }
            : undefined,
        city: filters.city,
      })
      .catch((e) => this.logger.error('History log failed', e));

    this.userInteractionsService
      .trackInteraction({
        userId: user._id,
        interactionType: InteractionType.SEARCH,
        source: InteractionSource.SEARCH_RESULTS,
        city: filters.city,
        metadata: { searchFilters: filters, resultsCount: total },
        location:
          filters.latitude && filters.longitude
            ? { type: 'Point', coordinates: [filters.longitude, filters.latitude] }
            : undefined,
      })
      .catch((e) => this.logger.error('Interaction track failed', e));
  }

  /**
   * Collapses two sequential updateOne calls into one atomic pipeline write.
   * $pull + $push in a single round-trip.
   */
  private async updateRecentlyViewed(
    userId: Types.ObjectId,
    propertyId: Types.ObjectId,
  ): Promise<void> {
    try {
      // Step 1: Remove existing entries for this property
      await this.userModel.updateOne(
        { _id: userId },
        { $pull: { recentlyViewed: { propertyId } } } as any
      );

      // Step 2: Push the new entry to the front of the array and limit to 50
      await this.userModel.updateOne(
        { _id: userId },
        {
          $push: {
            recentlyViewed: {
              $each: [{ propertyId, viewedAt: new Date() }],
              $position: 0,
              $slice: 50
            }
          }
        } as any
      );
    } catch (error) {
      this.logger.error('Failed to update recently viewed:', error);
    }
  }

  /**
   * Returns property IDs that have an overlapping confirmed/pending booking.
   * Uses dynamic model resolution to avoid circular imports.
   */
  private async getBookedPropertyIds(checkIn: Date, checkOut: Date): Promise<Types.ObjectId[]> {
    const bookings = await this.getBookingsAcross([{ checkIn, checkOut }]);
    return bookings.map((b) => b.propertyId);
  }

  /** Bookings holding whole listings on any night from the first stay to the last. */
  private async getBookingsAcross(
    windows: StayWindow[],
    propertyIds?: unknown[],
  ): Promise<{ propertyId: Types.ObjectId; checkIn: Date; checkOut: Date }[]> {
    try {
      const bookingModel = (this.propertyModel.db as any).model('Booking');
      if (!bookingModel) return [];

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
            // Hotel room bookings: one booked room doesn't make the whole hotel unavailable.
            { $or: [{ roomId: { $exists: false } }, { roomId: null }] },
            // The one rule (calendar-hold.ts): requests and failed payments don't hold dates.
            calendarHoldFilter(now),
          ],
        })
        .select('propertyId checkIn checkOut')
        .lean()
        .exec();
    } catch {
      this.logger.warn('Booking model not available — skipping availability filter');
      return [];
    }
  }

  /** Listings whose host blocked any night of the stay are left out of date searches. */
  private notHostBlockedFilter(checkIn: Date, checkOut: Date): any {
    return {
      unavailableDates: { $not: { $elemMatch: { from: { $lt: checkOut }, to: { $gt: checkIn } } } },
    };
  }

  // ─── Validation ──────────────────────────────────────────────────────────

  /** HoroHouse is Cameroon-only for now (see common/geo.util.ts). */
  private assertListingLocation(lat: number, lng: number): void {
    if (!isInCameroon(lat, lng)) {
      throw new BadRequestException('HoroHouse listings must be in Cameroon for now. Move the pin to your property in Cameroon.');
    }
  }

  /**
   * Turns { shortTermAmenities: { hasWifi: true } } into { 'shortTermAmenities.hasWifi': true }
   * so an update only touches the fields it sends.
   */
  private toMergeSet(dto: Record<string, any>, current?: Record<string, any>): Record<string, any> {
    const MERGED = new Set(['amenities', 'shortTermAmenities', 'houseRules', 'studentDetails']);
    // Old listings may hold an array or null here; Mongo can't set "amenities.x" inside
    // those, so the object is written whole for them.
    const canMerge = (key: string) => {
      const existing = current?.[key];
      return existing === undefined || (existing !== null && typeof existing === 'object' && !Array.isArray(existing));
    };
    const out: Record<string, any> = {};
    for (const [key, value] of Object.entries(dto)) {
      if (value === undefined) continue;
      if (MERGED.has(key) && canMerge(key) && value && typeof value === 'object' && !Array.isArray(value)) {
        for (const [sub, subValue] of Object.entries(value)) {
          if (subValue !== undefined) out[`${key}.${sub}`] = subValue;
        }
      } else {
        out[key] = value;
      }
    }
    return out;
  }

  /** Pending or confirmed stays that haven't ended yet (expired unpaid holds don't count). */
  private async countActiveBookings(propertyId: string): Promise<number> {
    try {
      const bookingModel = (this.propertyModel.db as any).model('Booking');
      const now = new Date();
      const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      return await bookingModel.countDocuments({
        propertyId: new Types.ObjectId(propertyId),
        status: { $in: ['pending', 'confirmed'] },
        checkOut: { $gte: today },
        $or: [{ paymentStatus: 'paid' }, { expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
      });
    } catch {
      return 0; // Booking model not registered (tests) — don't block
    }
  }

  private isValidCoordinate(lat: number, lng: number): boolean {
    return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  }

  private generateSlug(title: string): string {
    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
    // Append a short random suffix to guarantee uniqueness across concurrent inserts
    const suffix = Math.random().toString(36).slice(2, 7);
    return `${base}-${suffix}`;
  }

  private generateKeywords(property: any): string[] {
    const raw: string[] = [];
    if (property.title)       raw.push(...property.title.toLowerCase().split(' '));
    if (property.description) raw.push(...property.description.toLowerCase().split(' '));
    if (property.city)        raw.push(property.city.toLowerCase());
    if (property.neighborhood) raw.push(...property.neighborhood.toLowerCase().split(' '));
    if (property.type)        raw.push(property.type.toString().toLowerCase());
    // Listing type labels (help surface rent/short_term listings in search)
    if (property.listingType) {
      raw.push(property.listingType.toString().toLowerCase());
      if (property.listingType === 'rent')  raw.push('location', 'louer', 'rental');
      if (property.listingType === 'short_term') raw.push('sejour', 'nuit', 'hotel', 'airbnb');
      if (property.listingType === 'event_hall') raw.push('salle', 'fete', 'mariage', 'evenement', 'reception', 'event', 'hall', 'party');
    }
    // Furnished boost
    if (property.amenities?.furnished) raw.push('meuble', 'furnished');
    return [...new Set(raw)].filter((k) => k.length > 2);
  }

  validateShortTermFields(dto: any): void {
    if (!dto.pricingUnit) {
      throw new BadRequestException('pricingUnit is required for short-term listings');
    }
    if (dto.minNights && dto.maxNights && dto.minNights > dto.maxNights) {
      throw new BadRequestException('minNights cannot be greater than maxNights');
    }
    if (dto.shortTermAmenities?.checkInTime && !/^\d{2}:\d{2}$/.test(dto.shortTermAmenities.checkInTime)) {
      throw new BadRequestException('checkInTime must be in HH:mm format');
    }
    if (dto.shortTermAmenities?.checkOutTime && !/^\d{2}:\d{2}$/.test(dto.shortTermAmenities.checkOutTime)) {
      throw new BadRequestException('checkOutTime must be in HH:mm format');
    }
  }

  /** The calendar is the one part of a listing its co-hosts can also run. */
  private async assertCanManageCalendar(property: any, user: User): Promise<void> {
    try {
      this.assertCanManage(property, user);
    } catch (err) {
      if (!(await this.coHosts.isActive(user._id, property._id))) throw err;
    }
  }

  /** For upload routes: refuse before the upload is read */
  async assertCanManageById(propertyId: string, user: User): Promise<void> {
    if (!Types.ObjectId.isValid(propertyId)) throw new NotFoundException('Property not found');
    const property = await this.propertyModel.findById(propertyId).select('ownerId agentId hostId coHosts').exec();
    if (!property) throw new NotFoundException('Property not found');
    this.assertCanManage(property as any, user);
  }

  private assertCanManage(property: Property, user: User): void {
    const isOwner = property.ownerId.toString() === user._id.toString();
    const isAgent = property.agentId?.toString() === user._id.toString();
    const isAdmin = user.role === UserRole.ADMIN;
    if (!isOwner && !isAgent && !isAdmin) {
      throw new ForbiddenException('You can only manage your own properties');
    }
  }
}