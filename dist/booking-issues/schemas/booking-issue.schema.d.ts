import { Document, Types } from 'mongoose';
export type BookingIssueDocument = BookingIssue & Document;
export declare const ISSUE_CATEGORIES: readonly ["could_not_check_in", "not_as_described", "cleanliness", "safety", "missing_amenities", "host_unresponsive", "other"];
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];
export declare enum IssueStatus {
    OPEN = "open",
    RESOLVING = "resolving",
    RESOLVED = "resolved"
}
export declare enum IssueOutcome {
    REFUND = "refund",
    NO_REFUND = "no_refund"
}
export declare class BookingIssue {
    bookingId: Types.ObjectId;
    guestId: Types.ObjectId;
    hostId: Types.ObjectId;
    propertyId: Types.ObjectId;
    category: IssueCategory;
    description: string;
    photos: string[];
    hostResponse?: string;
    hostRespondedAt?: Date;
    payoutFrozen: boolean;
    status: IssueStatus;
    active: boolean;
    outcome?: IssueOutcome;
    refundAmount?: number;
    resolutionNote?: string;
    resolvedBy?: Types.ObjectId;
    resolvedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const BookingIssueSchema: mongoose.Schema<TClass>;
