export declare const STORE_PRODUCT_PREFIX = "com.horohouse.app";
export declare const STORE_PLANS: readonly ["host_starter", "host_growth", "host_pro", "host_elite"];
export declare const STORE_CYCLES: readonly ["monthly", "quarterly", "yearly"];
export declare const STORE_BOOSTS: readonly ["standard", "featured", "homepage", "social_media"];
export declare const STORE_BOOST_HOURS: readonly [24, 168, 720];
export type StoreProduct = {
    purpose: 'subscription';
    planName: string;
    billingCycle: string;
} | {
    purpose: 'boost';
    boostType: string;
    duration: number;
};
export declare function storeProductId(p: StoreProduct): string;
export declare function parseStoreProductId(id: string): StoreProduct | null;
export declare function allStoreProducts(): string[];
