import { Document, Types } from 'mongoose';
export type LeadDocument = Lead & Document;
export declare enum LeadStatus {
    NEW = "new",
    CONTACTED = "contacted",
    QUALIFIED = "qualified",
    LOST = "lost"
}
export declare enum LeadSource {
    WEBSITE = "website",
    REFERRAL = "referral",
    MESSAGE = "message",
    CAMPAIGN = "campaign"
}
export declare enum LeadPriority {
    LOW = "low",
    MEDIUM = "medium",
    HIGH = "high"
}
export declare class LeadNote {
    _id: Types.ObjectId;
    content: string;
    createdAt: Date;
}
export declare const LeadNoteSchema: mongoose.Schema<TClass>;
export declare class Lead {
    ownerId?: Types.ObjectId;
    name: string;
    email?: string;
    phone?: string;
    interest?: string;
    source: LeadSource;
    status: LeadStatus;
    location?: string;
    lastContactedAt?: Date;
    budget?: number;
    propertyType?: string;
    priority?: LeadPriority;
    assignedAgent?: string;
    tags: string[];
    notes: LeadNote[];
}
export declare const LeadSchema: mongoose.Schema<TClass>;
