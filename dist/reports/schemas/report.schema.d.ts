import { Document } from 'mongoose';
import { User } from '../../users/schemas/user.schema';
import { Property } from '../../properties/schemas/property.schema';
export type ReportDocument = Report & Document;
export declare class Report {
    reporter: User;
    property?: Property;
    reportedUser?: User;
    conversation?: any;
    evidence?: {
        byReported: boolean;
        text: string;
        at: Date;
        reported?: boolean;
    }[];
    reason: string;
    details?: string;
    status: string;
    adminNotes?: string;
}
export declare const ReportSchema: mongoose.Schema<TClass>;
