import { Document, Types } from 'mongoose';
export type ComparisonDocument = Comparison & Document;
export declare class Comparison {
    userId: Types.ObjectId;
    name: string;
    propertyIds: Types.ObjectId[];
    isPublic: boolean;
    shareToken?: string;
    viewsCount: number;
    createdAt: Date;
    updatedAt: Date;
}
export declare const ComparisonSchema: mongoose.Schema<TClass>;
