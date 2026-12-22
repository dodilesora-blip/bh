export declare class CityQueryDto {
    city?: string;
}
export declare class ItemsQueryDto extends CityQueryDto {
    q?: string;
    category?: string;
    sort?: 'price' | 'rating' | 'fast';
    maxPrice?: number;
}
export declare class CartLineDto {
    kind: 'kit' | 'item';
    offerId: string;
    qty: number;
    options?: Record<string, string>;
    removed?: string[];
}
export declare class PutCartDto {
    city: string;
    lines: CartLineDto[];
}
export declare class CreateOrderDto {
    address: string;
    district?: string;
    date: string;
    slot: 'morning' | 'afternoon' | 'evening';
    note?: string;
    leaseId?: string;
    recipientName?: string;
    recipientPhone?: string;
}
export declare class DisputeDto {
    reason: 'missing' | 'damaged' | 'wrong' | 'not_delivered' | 'faulty' | 'other';
    text?: string;
    photos?: string[];
}
export declare class RateDto {
    rating: number;
    review?: string;
}
export declare class InterestDto {
    city: string;
}
export declare class ZoneDto {
    city: string;
    district?: string;
    fee: number;
    minutes: number;
}
export declare class PayoutMethodDto {
    provider: 'mtn_momo' | 'orange_money';
    number: string;
    name: string;
}
export declare class DocumentDto {
    kind: 'registration' | 'id' | 'other';
    url: string;
}
export declare class ShopFieldsDto {
    name?: string;
    city?: string;
    address?: string;
    location?: {
        lat: number;
        lng: number;
    };
    phone?: string;
    whatsapp?: string;
    about?: string;
    logo?: string;
    photos?: string[];
    documents?: DocumentDto[];
    payoutMethod?: PayoutMethodDto;
    zones?: ZoneDto[];
    minOrder?: number;
    openingHours?: string;
}
export declare class ApplyShopDto extends ShopFieldsDto {
    inviteCode?: string;
    submit?: boolean;
}
export declare class UpdateShopDto extends ShopFieldsDto {
    paused?: boolean;
}
export declare class KitOfferDto {
    price: number;
    optionPrices?: Record<string, number>;
    removeDiscounts?: Record<string, number>;
    photos?: string[];
    available?: boolean;
    prepHours?: number;
}
export declare class ItemOptionValueDto {
    key: string;
    label: string;
    extra: number;
}
export declare class ItemOptionDto {
    key: string;
    label: string;
    values: ItemOptionValueDto[];
}
export declare class ItemOfferDto {
    itemTypeKey?: string;
    title?: string;
    brand?: string;
    description?: string;
    price?: number;
    options?: ItemOptionDto[];
    photos?: string[];
    stock?: number;
    warrantyDays?: number;
    assembly?: boolean;
    isActive?: boolean;
}
export declare class PartActionDto {
    reason?: string;
    code?: string;
}
export declare class AdminShopsQueryDto {
    status?: string;
    q?: string;
}
export declare class ReasonDto {
    reason?: string;
}
export declare class InviteShopDto {
    name: string;
    city: string;
    phone?: string;
}
export declare class AdminOrdersQueryDto {
    view?: string;
    city?: string;
}
export declare class ResolveDisputeDto {
    decision: 'refund_full' | 'refund_partial' | 'no_refund';
    amount?: number;
    note?: string;
}
export declare class SendPayoutDto {
    shopId: string;
    reference: string;
}
export declare class MarketDto {
    commissionPct?: number;
    serviceFee?: number;
    acceptHours?: number;
    holdHours?: number;
    cities?: string[];
}
export declare class TemplateLineDto {
    itemTypeKey: string;
    qty: number;
    removable: boolean;
}
export declare class TemplateDto {
    key?: string;
    name?: {
        en: string;
        fr: string;
    };
    description?: {
        en: string;
        fr: string;
    };
    icon?: string;
    image?: string;
    lines?: TemplateLineDto[];
    options?: any[];
    isActive?: boolean;
    order?: number;
}
export declare class ItemTypeDto {
    key?: string;
    name?: {
        en: string;
        fr: string;
    };
    category?: string;
    icon?: string;
    size?: 'small' | 'medium' | 'large';
    electrical?: boolean;
    keywords?: {
        en: string[];
        fr: string[];
    };
}
