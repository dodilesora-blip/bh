export declare class CoverageDto {
    fullyFunded?: boolean;
    tuition?: boolean;
    housing?: boolean;
    allowance?: boolean;
    flights?: boolean;
    amountText?: string;
}
export declare class CreateScholarshipDto {
    title: string;
    provider: string;
    providerType?: string;
    description?: string;
    levels?: string[];
    fields?: string[];
    destinationCountry: string;
    destinationCity?: string;
    eligibleNationalities?: string[];
    coverage?: CoverageDto;
    deadline?: string;
    language?: string;
    requirements?: string[];
    documents?: string[];
    applyUrl: string;
    sourceUrl?: string;
    isPublished?: boolean;
}
export declare class UpdateScholarshipDto {
    title?: string;
    provider?: string;
    providerType?: string;
    description?: string;
    levels?: string[];
    fields?: string[];
    destinationCountry?: string;
    destinationCity?: string;
    eligibleNationalities?: string[];
    coverage?: CoverageDto;
    deadline?: string | null;
    language?: string;
    requirements?: string[];
    documents?: string[];
    applyUrl?: string;
    sourceUrl?: string;
    isPublished?: boolean;
    markChecked?: boolean;
}
export declare class ScholarshipQueryDto {
    level?: string;
    field?: string;
    country?: string;
    fullyFunded?: boolean;
    withinDays?: number;
    q?: string;
    matched?: boolean;
    page?: number;
    limit?: number;
}
