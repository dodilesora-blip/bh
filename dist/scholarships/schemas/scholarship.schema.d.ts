import { Document, Types } from 'mongoose';
export declare const SCHOLARSHIP_LEVELS: readonly ["bachelor", "master", "phd", "diploma"];
export type ScholarshipLevel = (typeof SCHOLARSHIP_LEVELS)[number];
export declare const PROVIDER_TYPES: readonly ["government", "university", "foundation", "company", "other"];
export declare class ScholarshipCoverage {
    fullyFunded: boolean;
    tuition: boolean;
    housing: boolean;
    allowance: boolean;
    flights: boolean;
    amountText?: string;
}
export declare const ScholarshipCoverageSchema: mongoose.Schema<TClass>;
export declare class Scholarship {
    title: string;
    provider: string;
    providerType: string;
    description?: string;
    levels: ScholarshipLevel[];
    fields: string[];
    destinationCountry: string;
    destinationCity?: string;
    eligibleNationalities: string[];
    coverage: ScholarshipCoverage;
    deadline?: Date;
    language?: string;
    requirements: string[];
    documents: string[];
    applyUrl: string;
    sourceUrl?: string;
    lastCheckedAt: Date;
    isPublished: boolean;
    createdBy?: Types.ObjectId;
}
export type ScholarshipDocument = Scholarship & Document;
export declare const ScholarshipSchema: mongoose.Schema<TClass>;
export declare class SavedScholarship {
    userId: Types.ObjectId;
    scholarshipId: Types.ObjectId;
    reminded14: boolean;
    reminded3: boolean;
}
export type SavedScholarshipDocument = SavedScholarship & Document;
export declare const SavedScholarshipSchema: mongoose.Schema<TClass>;
