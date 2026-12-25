import type { KitLine, KitOption, Lang2 } from '../schemas/essentials.schema';
export declare const CM_MARKET: {
    country: string;
    name: string;
    currency: string;
    commissionPct: number;
    serviceFee: number;
    acceptHours: number;
    holdHours: number;
    cities: string[];
};
export declare const CM_ITEM_TYPES: {
    key: string;
    name: Lang2;
    category: "bedroom" | "kitchen" | "cleaning" | "furniture" | "study" | "bathroom";
    icon: string;
    size: "small" | "medium" | "large";
    electrical: boolean;
    keywords: {
        en: string[];
        fr: string[];
    };
    order: number;
}[];
export declare const CM_KITS: {
    key: string;
    name: Lang2;
    description: Lang2;
    icon: string;
    lines: KitLine[];
    options: KitOption[];
    order: number;
}[];
