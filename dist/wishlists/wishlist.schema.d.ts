import { Document, Types } from 'mongoose';
export type WishlistDocument = Wishlist & Document;
export declare class Wishlist {
    _id: Types.ObjectId;
    ownerId: Types.ObjectId;
    name: string;
    propertyIds: Types.ObjectId[];
    shareToken?: string;
    createdAt?: Date;
    updatedAt?: Date;
}
export declare const WishlistSchema: mongoose.Schema<TClass>;
