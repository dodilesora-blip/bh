import { Document, Types } from 'mongoose';
export type FeedbackDocument = Feedback & Document;
export declare const FEEDBACK_CATEGORIES: readonly ["suggestion", "bug", "other"];
export declare class Feedback {
    userId?: Types.ObjectId;
    rating?: number;
    category: string;
    message: string;
    device?: string;
}
export declare const FeedbackSchema: import("mongoose").Schema<Feedback, import("mongoose").Model<Feedback, any, any, any, Document<unknown, any, Feedback, any, {}> & Feedback & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Feedback, Document<unknown, {}, import("mongoose").FlatRecord<Feedback>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Feedback> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
