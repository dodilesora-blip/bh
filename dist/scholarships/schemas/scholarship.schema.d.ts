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
export declare const ScholarshipCoverageSchema: import("mongoose").Schema<ScholarshipCoverage, import("mongoose").Model<ScholarshipCoverage, any, any, any, Document<unknown, any, ScholarshipCoverage, any, {}> & ScholarshipCoverage & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, ScholarshipCoverage, Document<unknown, {}, import("mongoose").FlatRecord<ScholarshipCoverage>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<ScholarshipCoverage> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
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
export declare const ScholarshipSchema: import("mongoose").Schema<Scholarship, import("mongoose").Model<Scholarship, any, any, any, Document<unknown, any, Scholarship, any, {}> & Scholarship & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Scholarship, Document<unknown, {}, import("mongoose").FlatRecord<Scholarship>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Scholarship> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class SavedScholarship {
    userId: Types.ObjectId;
    scholarshipId: Types.ObjectId;
    reminded14: boolean;
    reminded3: boolean;
}
export type SavedScholarshipDocument = SavedScholarship & Document;
export declare const SavedScholarshipSchema: import("mongoose").Schema<SavedScholarship, import("mongoose").Model<SavedScholarship, any, any, any, Document<unknown, any, SavedScholarship, any, {}> & SavedScholarship & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, SavedScholarship, Document<unknown, {}, import("mongoose").FlatRecord<SavedScholarship>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<SavedScholarship> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
