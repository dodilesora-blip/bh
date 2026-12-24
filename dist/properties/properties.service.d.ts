import { OnModuleInit } from '@nestjs/common';
import { HostPlansService } from '../host-plans/host-plans.service';
import { HostInsightsService } from '../host-plans/host-insights.service';
import { Model, Types } from 'mongoose';
import { WatermarkService } from '../watermark/watermark.service';
import { CoHostsService } from '../co-hosts/co-hosts.service';
import { Property, PropertyDocument, PropertyType, ApprovalStatus, ListingType, PricingUnit, CancellationPolicy } from './schemas/property.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { HistoryService } from '../history/history.service';
import { UserInteractionsService } from '../user-interactions/user-interactions.service';
import { BlockDatesDto, UnblockDatesDto, CreatePropertyDto, UpdatePropertyDto, UpdateCalendarSettingsDto, SetCalendarPricesDto, AddExternalCalendarDto } from './dto/property.dto';
import { NearbyService, NearbyPlace } from '../geocoding/nearby.service';
import { NotificationsService } from '../notifications/notifications.service';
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
        northeast: {
            lat: number;
            lng: number;
        };
        southwest: {
            lat: number;
            lng: number;
        };
    };
    isInstantBookable?: boolean;
    minGuests?: number;
    cancellationPolicy?: CancellationPolicy;
    pricingUnit?: PricingUnit;
    checkIn?: Date;
    checkOut?: Date;
    flexDays?: number;
    minArea?: number;
    maxArea?: number;
    furnished?: boolean;
    neighborhood?: string;
    isStudentFriendly?: boolean;
    isFeatured?: boolean;
}
export interface PropertySearchOptions {
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    includeInactive?: boolean;
}
export interface ListingKindFilter {
    listingType?: string;
    propertyType?: string;
    isStudentFriendly?: boolean;
}
export declare function listingKindQuery(kind: ListingKindFilter): Record<string, unknown>;
export declare class PropertiesService implements OnModuleInit {
    private propertyModel;
    private userModel;
    private historyService;
    private userInteractionsService;
    private watermarkService;
    private coHosts;
    private readonly hostPlans?;
    private readonly hostInsights?;
    private readonly nearby?;
    private readonly notifications?;
    private readonly logger;
    private readonly cache;
    private readonly CACHE_TTL_MS;
    private readonly POPULAR_CITIES_TTL_MS;
    private readonly FEATURED_TTL_MS;
    constructor(propertyModel: Model<PropertyDocument>, userModel: Model<UserDocument>, historyService: HistoryService, userInteractionsService: UserInteractionsService, watermarkService: WatermarkService, coHosts: CoHostsService, hostPlans?: HostPlansService | undefined, hostInsights?: HostInsightsService | undefined, nearby?: NearbyService | undefined, notifications?: NotificationsService | undefined);
    private notifyReviewDecision;
    getNearby(id: string): Promise<{
        radius: number;
        places: NearbyPlace[];
    }>;
    onModuleInit(): Promise<void>;
    private hideSaleListings;
    private ensureIndexes;
    private cacheGet;
    private cacheSet;
    private cacheInvalidate;
    create(createPropertyDto: CreatePropertyDto, user: User): Promise<Property>;
    findAll(filters?: PropertySearchFilters, options?: PropertySearchOptions, user?: User): Promise<{
        properties: Property[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    findNearby(latitude: number, longitude: number, radiusKm?: number, limit?: number, user?: User, kind?: ListingKindFilter): Promise<Property[]>;
    findBySlug(slug: string, user?: User): Promise<Property>;
    findOne(id: string, user?: User): Promise<Property>;
    update(id: string, updatePropertyDto: UpdatePropertyDto, user: User): Promise<Property>;
    getAllPropertiesAdmin(filters?: {
        approvalStatus?: ApprovalStatus;
        propertyType?: PropertyType;
        listingType?: ListingType;
        city?: string;
        ownerId?: string;
        search?: string;
    }, options?: PropertySearchOptions): Promise<{
        properties: Property[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    getAdminMap(): Promise<{
        properties: any[];
        total: number;
    }>;
    approveProperty(id: string, admin: User): Promise<Property>;
    rejectProperty(id: string, reason: string | undefined, admin: User): Promise<Property>;
    remove(id: string, user: User): Promise<void>;
    uploadImages(propertyId: string, files: {
        buffer: Buffer;
        filename?: string;
    }[], user: User): Promise<Property>;
    deleteImage(propertyId: string, imagePublicId: string, user: User): Promise<Property>;
    uploadVideos(propertyId: string, files: {
        buffer: Buffer;
        filename?: string;
    }[], user: User): Promise<Property>;
    deleteVideo(propertyId: string, videoPublicId: string, user: User): Promise<Property>;
    getMostViewed(limit?: number, kind?: ListingKindFilter): Promise<Property[]>;
    getRecent(limit?: number): Promise<Property[]>;
    getFeatured(limit?: number): Promise<Property[]>;
    getPopularCities(limit?: number, listingType?: ListingType): Promise<Array<{
        city: string;
        count: number;
    }>>;
    getSimilarProperties(propertyId: string, limit?: number): Promise<Property[]>;
    getUserFavorites(userId: string, options?: PropertySearchOptions): Promise<{
        properties: any[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    setAutoApproveForHost(userId: string, enabled: boolean): Promise<{
        enabled: boolean;
        updated: number;
    }>;
    getMyProperties(filters: PropertySearchFilters | undefined, options: PropertySearchOptions | undefined, userId: string): Promise<{
        properties: Property[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    geocodeAddress(address: string, city?: string, country?: string): Promise<{
        latitude: number;
        longitude: number;
    } | null>;
    searchByText(searchText: string, filters?: PropertySearchFilters, options?: PropertySearchOptions, user?: User): Promise<{
        properties: (import("mongoose").FlattenMaps<PropertyDocument> & Required<{
            _id: Types.ObjectId;
        }> & {
            __v: number;
        })[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    getShortTermListings(filters?: {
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
    }, options?: {
        page?: number;
        limit?: number;
        sortBy?: string;
        sortOrder?: 'asc' | 'desc';
    }): Promise<{
        properties: Property[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    private applyDateFilter;
    private attachDateQuotes;
    private attachStayQuotes;
    blockDates(propertyId: string, dto: BlockDatesDto, user: User): Promise<Property>;
    unblockDates(propertyId: string, dto: UnblockDatesDto, user: User): Promise<Property>;
    getBlockedDates(propertyId: string): Promise<{
        unavailableDates: any[];
    }>;
    getCalendarSettings(propertyId: string, user: User): Promise<{
        basePrice: number;
        weekendPrice: number | null;
        priceOverrides: Record<string, number>;
        minNights: number;
        maxNights: number;
        noticeDays: number;
        windowMonths: number;
        externalCalendars: {
            id: string;
            name: string;
            url: string;
            lastSyncedAt?: Date | null;
            lastSyncError?: string | null;
            lastSyncedCount?: number;
        }[];
        exportUrl: string;
    }>;
    updateCalendarSettings(propertyId: string, dto: UpdateCalendarSettingsDto, user: User): Promise<{
        basePrice: number;
        weekendPrice: number | null;
        priceOverrides: Record<string, number>;
        minNights: number;
        maxNights: number;
        noticeDays: number;
        windowMonths: number;
        externalCalendars: {
            id: string;
            name: string;
            url: string;
            lastSyncedAt?: Date | null;
            lastSyncError?: string | null;
            lastSyncedCount?: number;
        }[];
        exportUrl: string;
    }>;
    setCalendarPrices(propertyId: string, dto: SetCalendarPricesDto, user: User): Promise<{
        priceOverrides: any;
    }>;
    addExternalCalendar(propertyId: string, dto: AddExternalCalendarDto, user: User): Promise<{
        lastSyncedAt: Date | null;
        lastSyncError: string | null;
        lastSyncedCount: number;
        id: string;
        name: string;
        url: string;
    }>;
    syncExternalCalendar(propertyId: string, calendarId: string): Promise<{
        lastSyncedAt: Date | null;
        lastSyncError: string | null;
        lastSyncedCount: number;
    }>;
    syncExternalCalendarForHost(propertyId: string, calendarId: string, user: User): Promise<{
        lastSyncedAt: Date | null;
        lastSyncError: string | null;
        lastSyncedCount: number;
    }>;
    syncAllExternalCalendars(): Promise<number>;
    getIcalFeed(token: string): Promise<string>;
    removeExternalCalendar(propertyId: string, calendarId: string, user: User): Promise<{
        success: boolean;
    }>;
    getShortTermById(propertyId: string): Promise<any>;
    trackTourView(propertyId: string): Promise<void>;
    private listingProjection;
    private buildBaseListQuery;
    private buildFilterQuery;
    private fireAnalytics;
    private updateRecentlyViewed;
    private getBookedPropertyIds;
    private getBookingsAcross;
    private notHostBlockedFilter;
    private assertListingLocation;
    private toMergeSet;
    private countActiveBookings;
    private isValidCoordinate;
    private generateSlug;
    private generateKeywords;
    validateShortTermFields(dto: any): void;
    private assertCanManageCalendar;
    assertCanManageById(propertyId: string, user: User): Promise<void>;
    private assertCanManage;
}
