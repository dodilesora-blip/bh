import { HydratedDocument, Types } from 'mongoose';
export type Lang2 = {
    en: string;
    fr: string;
};
export declare class EssMarket {
    country: string;
    name: string;
    currency: string;
    commissionPct: number;
    serviceFee: number;
    acceptHours: number;
    holdHours: number;
    cities: string[];
    isActive: boolean;
}
export type EssMarketDocument = HydratedDocument<EssMarket>;
export declare const EssMarketSchema: import("mongoose").Schema<EssMarket, import("mongoose").Model<EssMarket, any, any, any, import("mongoose").Document<unknown, any, EssMarket, any, {}> & EssMarket & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssMarket, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssMarket>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssMarket> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare const ESS_CATEGORIES: readonly ["bedroom", "kitchen", "cleaning", "furniture", "study", "bathroom"];
export type EssCategory = (typeof ESS_CATEGORIES)[number];
export declare class EssItemType {
    key: string;
    name: Lang2;
    category: EssCategory;
    icon: string;
    size: 'small' | 'medium' | 'large';
    electrical: boolean;
    keywords: {
        en: string[];
        fr: string[];
    };
    order: number;
}
export type EssItemTypeDocument = HydratedDocument<EssItemType>;
export declare const EssItemTypeSchema: import("mongoose").Schema<EssItemType, import("mongoose").Model<EssItemType, any, any, any, import("mongoose").Document<unknown, any, EssItemType, any, {}> & EssItemType & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssItemType, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssItemType>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssItemType> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export interface KitLine {
    itemTypeKey: string;
    qty: number;
    removable: boolean;
}
export interface KitOption {
    key: string;
    label: Lang2;
    values: {
        key: string;
        label: Lang2;
    }[];
}
export declare class EssKitTemplate {
    country: string;
    key: string;
    name: Lang2;
    description: Lang2;
    icon: string;
    image?: string;
    lines: KitLine[];
    options: KitOption[];
    isActive: boolean;
    order: number;
}
export type EssKitTemplateDocument = HydratedDocument<EssKitTemplate>;
export declare const EssKitTemplateSchema: import("mongoose").Schema<EssKitTemplate, import("mongoose").Model<EssKitTemplate, any, any, any, import("mongoose").Document<unknown, any, EssKitTemplate, any, {}> & EssKitTemplate & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssKitTemplate, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssKitTemplate>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssKitTemplate> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export type ShopStatus = 'invited' | 'pending' | 'approved' | 'rejected' | 'suspended';
export interface ShopZone {
    city: string;
    cityKey: string;
    district?: string;
    fee: number;
    minutes: number;
}
export declare class EssShop {
    ownerId?: Types.ObjectId;
    name: string;
    slug: string;
    country: string;
    city: string;
    address: string;
    location?: {
        lat: number;
        lng: number;
    };
    phone: string;
    whatsapp?: string;
    about?: string;
    logo?: string;
    photos: string[];
    documents: {
        kind: 'registration' | 'id' | 'other';
        url: string;
    }[];
    payoutMethod?: {
        provider: 'mtn_momo' | 'orange_money';
        number: string;
        name: string;
    };
    zones: ShopZone[];
    minOrder: number;
    openingHours?: string;
    status: ShopStatus;
    statusReason?: string;
    paused: boolean;
    inviteCode?: string;
    rating: number;
    ratingCount: number;
    deliveredCount: number;
    approvedAt?: Date;
    submittedAt?: Date;
    createdAt?: Date;
}
export type EssShopDocument = HydratedDocument<EssShop>;
export declare const EssShopSchema: import("mongoose").Schema<EssShop, import("mongoose").Model<EssShop, any, any, any, import("mongoose").Document<unknown, any, EssShop, any, {}> & EssShop & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssShop, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssShop>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssShop> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class EssKitOffer {
    shopId: Types.ObjectId;
    templateId: Types.ObjectId;
    price: number;
    optionPrices: Record<string, number>;
    removeDiscounts: Record<string, number>;
    photos: string[];
    available: boolean;
    prepHours: number;
}
export type EssKitOfferDocument = HydratedDocument<EssKitOffer>;
export declare const EssKitOfferSchema: import("mongoose").Schema<EssKitOffer, import("mongoose").Model<EssKitOffer, any, any, any, import("mongoose").Document<unknown, any, EssKitOffer, any, {}> & EssKitOffer & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssKitOffer, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssKitOffer>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssKitOffer> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export interface ItemOption {
    key: string;
    label: string;
    values: {
        key: string;
        label: string;
        extra: number;
    }[];
}
export declare class EssItemOffer {
    shopId: Types.ObjectId;
    itemTypeKey: string;
    title: string;
    brand?: string;
    description?: string;
    price: number;
    options: ItemOption[];
    photos: string[];
    stock: number;
    warrantyDays?: number;
    assembly: boolean;
    isActive: boolean;
}
export type EssItemOfferDocument = HydratedDocument<EssItemOffer>;
export declare const EssItemOfferSchema: import("mongoose").Schema<EssItemOffer, import("mongoose").Model<EssItemOffer, any, any, any, import("mongoose").Document<unknown, any, EssItemOffer, any, {}> & EssItemOffer & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssItemOffer, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssItemOffer>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssItemOffer> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export interface CartLine {
    kind: 'kit' | 'item';
    offerId: string;
    qty: number;
    options?: Record<string, string>;
    removed?: string[];
}
export declare class EssCart {
    userId: Types.ObjectId;
    city: string;
    lines: CartLine[];
}
export type EssCartDocument = HydratedDocument<EssCart>;
export declare const EssCartSchema: import("mongoose").Schema<EssCart, import("mongoose").Model<EssCart, any, any, any, import("mongoose").Document<unknown, any, EssCart, any, {}> & EssCart & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssCart, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssCart>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssCart> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export type OrderStatus = 'pending_payment' | 'paid' | 'expired' | 'closed';
export type PartStatus = 'placed' | 'accepted' | 'packed' | 'out' | 'delivered' | 'cancelled' | 'disputed';
export interface OrderLine {
    kind: 'kit' | 'item';
    offerId: string;
    name: Lang2;
    icon?: string;
    iconKey?: string;
    photo?: string;
    unitPrice: number;
    qty: number;
    total: number;
    choices: Lang2[];
    removed: Lang2[];
    contents?: Lang2[];
    warrantyDays?: number;
}
export interface OrderPart {
    _id: Types.ObjectId;
    shopId: Types.ObjectId;
    shopName: string;
    lines: OrderLine[];
    subtotal: number;
    deliveryFee: number;
    commission: number;
    net: number;
    status: PartStatus;
    timeline: {
        status: string;
        at: Date;
        note?: string;
    }[];
    codeTries: number;
    codeLocked?: boolean;
    acceptedAt?: Date;
    deliveredAt?: Date;
    remindedAt?: Date;
    cancelReason?: string;
    cancelledBy?: 'student' | 'shop' | 'system' | 'admin';
    rating?: number;
    review?: string;
    ratedAt?: Date;
    dispute?: {
        reason: 'missing' | 'damaged' | 'wrong' | 'not_delivered' | 'faulty' | 'other';
        text?: string;
        photos: string[];
        openedAt: Date;
        status: 'open' | 'resolved';
        decision?: 'refund_full' | 'refund_partial' | 'no_refund';
        note?: string;
        resolvedAt?: Date;
    };
    refund?: {
        amount: number;
        status: 'pending' | 'done' | 'failed';
        error?: string;
        at?: Date;
    };
    payout: {
        status: 'none' | 'held' | 'ready' | 'paid';
        releaseAt?: Date;
        payoutId?: Types.ObjectId;
    };
}
export declare class EssOrder {
    number: string;
    userId: Types.ObjectId;
    recipient: {
        name: string;
        phone: string;
        forSomeoneElse?: boolean;
    };
    country: string;
    currency: string;
    delivery: {
        address: string;
        city: string;
        district?: string;
        date: string;
        slot: 'morning' | 'afternoon' | 'evening';
        note?: string;
        leaseId?: string;
    };
    parts: OrderPart[];
    subtotal: number;
    deliveryFees: number;
    serviceFee: number;
    total: number;
    commission: number;
    payment?: {
        checkoutPaymentId?: string;
        providerReference?: string;
        method?: string;
        paidAt?: Date;
    };
    status: OrderStatus;
    expiresAt: Date;
    createdAt?: Date;
}
export type EssOrderDocument = HydratedDocument<EssOrder>;
export declare const EssOrderSchema: import("mongoose").Schema<EssOrder, import("mongoose").Model<EssOrder, any, any, any, import("mongoose").Document<unknown, any, EssOrder, any, {}> & EssOrder & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssOrder, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssOrder>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssOrder> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class EssPayout {
    shopId: Types.ObjectId;
    shopName: string;
    parts: {
        orderId: string;
        partId: string;
        number: string;
    }[];
    gross: number;
    commission: number;
    net: number;
    status: 'sent';
    reference: string;
    to?: {
        provider: string;
        number: string;
        name: string;
    };
    sentBy?: Types.ObjectId;
    sentAt?: Date;
    createdAt?: Date;
}
export type EssPayoutDocument = HydratedDocument<EssPayout>;
export declare const EssPayoutSchema: import("mongoose").Schema<EssPayout, import("mongoose").Model<EssPayout, any, any, any, import("mongoose").Document<unknown, any, EssPayout, any, {}> & EssPayout & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssPayout, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssPayout>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssPayout> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class EssInterest {
    userId: Types.ObjectId;
    city: string;
}
export type EssInterestDocument = HydratedDocument<EssInterest>;
export declare const EssInterestSchema: import("mongoose").Schema<EssInterest, import("mongoose").Model<EssInterest, any, any, any, import("mongoose").Document<unknown, any, EssInterest, any, {}> & EssInterest & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EssInterest, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<EssInterest>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<EssInterest> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
