import { Document } from 'mongoose';
export type NewsletterDocument = Newsletter & Document;
export declare class Newsletter {
    email: string;
    isActive: boolean;
}
export declare const NewsletterSchema: mongoose.Schema<TClass>;
