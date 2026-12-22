import { Document, Model, Types } from 'mongoose';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { BookingDocument } from '../bookings/schema/booking.schema';
import { HostPlansService } from './host-plans.service';
export declare class ListingViewDay {
    propertyId: Types.ObjectId;
    day: string;
    n: number;
}
export type ListingViewDayDocument = ListingViewDay & Document;
export declare const ListingViewDaySchema: import("mongoose").Schema<ListingViewDay, Model<ListingViewDay, any, any, any, Document<unknown, any, ListingViewDay, any, {}> & ListingViewDay & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ListingViewDay, Document<unknown, {}, import("mongoose").FlatRecord<ListingViewDay>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ListingViewDay> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class HostInsightsService {
    private readonly views;
    private readonly properties;
    private readonly bookings;
    private readonly plans;
    private readonly logger;
    constructor(views: Model<ListingViewDayDocument>, properties: Model<PropertyDocument>, bookings: Model<BookingDocument>, plans: HostPlansService);
    recordView(propertyId: string): void;
    private earned;
    forHost(hostId: string): Promise<{
        plan: import("./host-plan-tiers").HostPlanName;
        level: "basic";
        canExport: boolean;
        basic: {
            views30: any;
            viewsTotal: any;
            bookings30: number;
            earnings30: number;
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
            bookings30: number;
            earnings30: number;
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
}
