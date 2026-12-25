import { Document } from 'mongoose';
export type CategoryDocument = Category & Document;
export declare class Category {
    name: string;
    slug: string;
    description: string;
    icon: string;
    coverImage: string;
    accentColor: string;
    metaTitle: string;
    metaDescription: string;
    postCount: number;
    isActive: boolean;
    sortOrder: number;
}
export declare const CategorySchema: mongoose.Schema<TClass>;
