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
export declare const FeedbackSchema: mongoose.Schema<TClass>;
