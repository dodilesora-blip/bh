import { Document } from 'mongoose';
export type TagDocument = Tag & Document;
export declare class Tag {
    name: string;
    slug: string;
    description: string;
    usageCount: number;
    isActive: boolean;
}
export declare const TagSchema: mongoose.Schema<TClass>;
