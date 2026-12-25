import { HostPlansService } from './host-plans.service';
import { HostInsightsService } from './host-insights.service';
import { ListingWriterService } from './listing-writer.service';
import { PromoCodesService } from './promo-codes.service';
declare class TrialDto {
    planName: string;
}
declare class ReferralDto {
    code: string;
}
declare class WriterDto {
    lang?: 'en' | 'fr';
    type?: string;
    listingType?: string;
    city?: string;
    neighborhood?: string;
    bedrooms?: number;
    bathrooms?: number;
    maxGuests?: number;
    area?: number;
    amenities?: string[];
    notes?: string;
    currentTitle?: string;
    currentDescription?: string;
    maxChars?: number;
}
declare class PromoDto {
    code?: string;
    percentOff?: number;
    propertyIds?: string[];
    minNights?: number;
    startsAt?: string | null;
    endsAt?: string | null;
    maxUses?: number | null;
    isActive?: boolean;
}
declare class PromoCheckDto {
    code: string;
    propertyId: string;
    nights?: number;
}
export declare class HostPlansController {
    private readonly plans;
    private readonly insights;
    private readonly writer;
    constructor(plans: HostPlansService, insights: HostInsightsService, writer: ListingWriterService);
    me(req: any): Promise<{
        aiWriterAvailable: boolean;
        plan: import("./host-plan-tiers").HostPlanName;
        kind: any;
        tier: import("./host-plan-tiers").HostTier;
        subscription: {
            id: string;
            plan: any;
            billingCycle: any;
            startDate: any;
            endDate: any;
            price: any;
            kind: any;
        } | null;
        next: {
            plan: any;
            billingCycle: any;
            startDate: any;
            endDate: any;
        } | null;
        usage: {
            listings: {
                used: any;
                limit: number;
            };
            boosts: {
                used: any;
                limit: number;
                welcomeLeft: any;
            };
            coHosts: {
                used: any;
                limit: number;
            };
            scheduledMessages: {
                used: any;
                limit: number;
            };
            aiWriter: {
                used: any;
                limit: number;
                period: "lifetime" | "month";
            };
            smartPricing: {
                limit: number;
            };
        };
        changes: Record<string, Record<string, import("./host-plans.service").PlanChange | {
            error: string;
        }>>;
        offers: {
            trial: any;
            founding: any;
            referral: {
                code: any;
                rewards: any;
                maxRewards: number;
                days: number;
                enteredCode: boolean;
                canEnterCode: boolean;
            };
        };
        dedicatedContact: string | null;
    }>;
    trial(req: any, dto: TrialDto): Promise<any>;
    founding(req: any): Promise<any>;
    referral(req: any, dto: ReferralDto): Promise<{
        ok: boolean;
    }>;
    hostInsights(req: any): Promise<{
        plan: import("./host-plan-tiers").HostPlanName;
        level: "basic";
        canExport: boolean;
        basic: {
            views30: any;
            viewsTotal: any;
            bookings30: any;
            earnings30: any;
            occupancy30: number;
            rating: number;
            reviews: any;
            listings: number;
            activeListings: number;
            upcoming: number;
        };
        months?: undefined;
        listings?: undefined;
        earnings12m?: undefined;
    } | {
        plan: import("./host-plan-tiers").HostPlanName;
        level: "full";
        canExport: boolean;
        basic: {
            conversion30: number;
            views30: any;
            viewsTotal: any;
            bookings30: any;
            earnings30: any;
            occupancy30: number;
            rating: number;
            reviews: any;
            listings: number;
            activeListings: number;
            upcoming: number;
        };
        months: {
            month: string;
            earnings: number;
            bookings: number;
            nights: number;
            views: number;
            cancelled: number;
        }[];
        listings: {
            id: string;
            title: any;
            city: any;
            image: any;
            views30: any;
            viewsTotal: any;
            bookings30: number;
            bookings12m: number;
            earnings30: any;
            earnings12m: any;
            conversion30: number;
            rating: any;
            reviews: any;
            online: boolean;
        }[];
        earnings12m: number;
    }>;
    write(req: any, dto: WriterDto): Promise<{
        title: string;
        description: string;
        remaining: number;
    }>;
}
export declare class PromoCodesController {
    private readonly codes;
    constructor(codes: PromoCodesService);
    mine(req: any): Promise<{
        canCreate: boolean;
        codes: any;
    }>;
    create(req: any, dto: PromoDto): Promise<{
        id: string;
        code: any;
        percentOff: any;
        propertyIds: any;
        minNights: any;
        startsAt: any;
        endsAt: any;
        maxUses: any;
        uses: any;
        isActive: boolean;
        createdAt: any;
    }>;
    check(dto: PromoCheckDto): Promise<{
        code: any;
        percentOff: any;
        minNights: any;
    }>;
    update(req: any, id: string, dto: PromoDto): Promise<{
        id: string;
        code: any;
        percentOff: any;
        propertyIds: any;
        minNights: any;
        startsAt: any;
        endsAt: any;
        maxUses: any;
        uses: any;
        isActive: boolean;
        createdAt: any;
    }>;
    remove(req: any, id: string): Promise<void>;
}
export {};
