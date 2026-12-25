import { Document, Types } from 'mongoose';
export type ListingBoostDocument = ListingBoost & Document;
export declare enum BoostType {
    STANDARD = "standard",
    FEATURED = "featured",
    HIGHLIGHT = "highlight",
    TOP = "top",
    HOMEPAGE = "homepage",
    SOCIAL_MEDIA = "social_media"
}
export declare enum BoostStatus {
    PENDING = "pending",
    ACTIVE = "active",
    EXPIRED = "expired",
    CANCELLED = "cancelled"
}
export declare class ListingBoost {
    userId: Types.ObjectId;
    propertyId: Types.ObjectId;
    boostType: BoostType;
    status: BoostStatus;
    duration: number;
    price: number;
    currency?: string;
    startDate?: Date;
    endDate?: Date;
    paymentDate?: Date;
    transactionId?: Types.ObjectId;
    impressions?: number;
    clicks?: number;
    inquiries?: number;
    keepFeatured?: boolean;
    cancelledAt?: Date;
    cancellationReason?: string;
    metadata?: Record<string, any>;
    createdAt: Date;
    updatedAt: Date;
}
export declare const ListingBoostSchema: mongoose.Schema<TClass>;
