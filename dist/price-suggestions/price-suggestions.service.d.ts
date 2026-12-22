import { HostPlansService } from '../host-plans/host-plans.service';
import { Model } from 'mongoose';
import { CoHostsService } from '../co-hosts/co-hosts.service';
import { SubscriptionsService } from '../payments/services/subscriptions.service';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { RoomDocument } from '../rooms/schemas/room.schema';
export declare const MIN_COMPARABLES = 5;
export type PriceSuggestion = {
    available: false;
    reason: 'plan' | 'rooms' | 'not_enough_data';
    comparableCount?: number;
} | {
    available: true;
    scope: 'similar' | 'city';
    city: string;
    comparableCount: number;
    currentPrice: number;
    suggestedPrice: number;
    low: number;
    high: number;
    suggestedWeekendPrice: number | null;
};
type Comparable = {
    price: number;
    weekendPrice?: number | null;
};
export declare function suggestFromComparables(comparables: Comparable[]): {
    suggestedPrice: number;
    low: number;
    high: number;
    suggestedWeekendPrice: number | null;
};
export declare class PriceSuggestionsService {
    private readonly propertyModel;
    private readonly roomModel;
    private readonly subscriptions;
    private readonly coHosts;
    private readonly hostPlans?;
    constructor(propertyModel: Model<PropertyDocument>, roomModel: Model<RoomDocument>, subscriptions: SubscriptionsService, coHosts: CoHostsService, hostPlans?: HostPlansService | undefined);
    forListing(user: {
        _id?: any;
        id?: any;
        role?: string;
    }, propertyId: string): Promise<PriceSuggestion>;
    private comparables;
}
export {};
