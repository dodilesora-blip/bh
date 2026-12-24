import { HostPlansService } from '../host-plans/host-plans.service';
import { FastifyRequest } from 'fastify';
import { PropertiesService } from './properties.service';
import { UsersService } from '../users/users.service';
import { CreatePropertyDto, UpdatePropertyDto, BlockDatesDto, UnblockDatesDto, UpdateCalendarSettingsDto, SetCalendarPricesDto, AddExternalCalendarDto } from './dto/property.dto';
import { User } from '../users/schemas/user.schema';
import { ListingType } from './schemas/property.schema';
export declare class PropertiesController {
    private readonly propertiesService;
    private readonly usersService;
    private readonly hostPlans;
    private readonly logger;
    constructor(propertiesService: PropertiesService, usersService: UsersService, hostPlans: HostPlansService);
    private userIdOf;
    create(createPropertyDto: CreatePropertyDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    findAll(query: any, req: FastifyRequest & {
        user?: User;
    }): Promise<{
        properties: import("./schemas/property.schema").Property[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    findNearby(latitude: string, longitude: string, req: FastifyRequest & {
        user?: User;
    }, radius?: string, limit?: string, listingType?: string, propertyType?: string, isStudentFriendly?: string): Promise<import("./schemas/property.schema").Property[]>;
    searchByText(query: any, req: FastifyRequest & {
        user?: User;
    }): Promise<{
        properties: (import("mongoose").FlattenMaps<import("./schemas/property.schema").PropertyDocument> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        })[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    getMostViewed(limit?: string, listingType?: string, propertyType?: string, isStudentFriendly?: string): Promise<import("./schemas/property.schema").Property[]>;
    getRecent(limit?: string): Promise<import("./schemas/property.schema").Property[]>;
    getFeatured(limit?: string): Promise<import("./schemas/property.schema").Property[]>;
    getPopularCities(limit?: string, listingType?: ListingType): Promise<{
        city: string;
        count: number;
    }[]>;
    adminGetAllProperties(query: any, req: FastifyRequest & {
        user: User;
    }): Promise<{
        properties: import("./schemas/property.schema").Property[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    adminMap(): Promise<{
        properties: any[];
        total: number;
    }>;
    approveProperty(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    rejectProperty(id: string, body: {
        reason?: string;
    }, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    getShortTermListings(query: any): Promise<{
        properties: import("./schemas/property.schema").Property[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    getShortTermById(id: string): Promise<any>;
    getNearby(id: string): Promise<{
        radius: number;
        places: import("../geocoding/nearby.service").NearbyPlace[];
    }>;
    getBlockedDates(id: string): Promise<{
        unavailableDates: any[];
    }>;
    blockDates(id: string, dto: BlockDatesDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    unblockDates(id: string, dto: UnblockDatesDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    getCalendarSettings(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<{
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
    updateCalendarSettings(id: string, dto: UpdateCalendarSettingsDto, req: FastifyRequest & {
        user: User;
    }): Promise<{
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
    setCalendarPrices(id: string, dto: SetCalendarPricesDto, req: FastifyRequest & {
        user: User;
    }): Promise<{
        priceOverrides: any;
    }>;
    addExternalCalendar(id: string, dto: AddExternalCalendarDto, req: FastifyRequest & {
        user: User;
    }): Promise<{
        lastSyncedAt: Date | null;
        lastSyncError: string | null;
        lastSyncedCount: number;
        id: string;
        name: string;
        url: string;
    }>;
    syncExternalCalendar(id: string, calendarId: string, req: FastifyRequest & {
        user: User;
    }): Promise<{
        lastSyncedAt: Date | null;
        lastSyncError: string | null;
        lastSyncedCount: number;
    }>;
    getIcalFeed(token: string): Promise<string>;
    removeExternalCalendar(id: string, calendarId: string, req: FastifyRequest & {
        user: User;
    }): Promise<{
        success: boolean;
    }>;
    trackTourView(body: {
        propertyId: string;
    }): Promise<void>;
    findBySlug(slug: string, req: FastifyRequest & {
        user?: User;
    }): Promise<import("./schemas/property.schema").Property>;
    findOne(id: string, req: FastifyRequest & {
        user?: User;
    }): Promise<import("./schemas/property.schema").Property>;
    update(id: string, updatePropertyDto: UpdatePropertyDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    remove(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<{
        message: string;
    }>;
    getMyProperties(query: any, req: FastifyRequest & {
        user: User;
    }): Promise<{
        properties: import("./schemas/property.schema").Property[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    setMyAutoApprove(body: {
        enabled: boolean;
    }, req: FastifyRequest & {
        user: User;
    }): Promise<{
        enabled: boolean;
        updated: number;
    }>;
    toggleFeatured(id: string, body: {
        isFeatured: boolean;
    }, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    toggleVerified(id: string, body: {
        isVerified: boolean;
    }, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    toggleActive(id: string, body: {
        isActive: boolean;
    }, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/property.schema").Property>;
    getMyFavorites(query: any, req: FastifyRequest & {
        user: User;
    }): Promise<{
        properties: any[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    getSimilarProperties(id: string, limit?: string): Promise<import("./schemas/property.schema").Property[]>;
    uploadImages(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<{
        message: string;
        property: import("./schemas/property.schema").Property;
    }>;
    deleteImage(id: string, imageId: string, req: FastifyRequest & {
        user: User;
    }): Promise<{
        message: string;
        property: import("./schemas/property.schema").Property;
    }>;
    uploadVideos(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<{
        message: string;
        property: import("./schemas/property.schema").Property;
    }>;
    deleteVideo(id: string, videoId: string, req: FastifyRequest & {
        user: User;
    }): Promise<{
        message: string;
        property: import("./schemas/property.schema").Property;
    }>;
}
