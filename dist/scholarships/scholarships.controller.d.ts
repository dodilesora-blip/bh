import { ScholarshipsService } from './scholarships.service';
import { CreateScholarshipDto, ScholarshipQueryDto, UpdateScholarshipDto } from './dto/scholarship.dto';
declare class AdminScholarshipQueryDto {
    q?: string;
    status?: 'published' | 'draft' | 'expired';
}
export declare class ScholarshipsController {
    private readonly service;
    constructor(service: ScholarshipsService);
    adminList(q: AdminScholarshipQueryDto): Promise<any>;
    create(req: any, dto: CreateScholarshipDto): Promise<{
        _id: string;
        title: any;
        provider: any;
        providerType: any;
        description: any;
        levels: any;
        fields: any;
        destinationCountry: any;
        destinationCity: any;
        eligibleNationalities: any;
        coverage: any;
        deadline: string | null;
        daysLeft: number | null;
        language: any;
        requirements: any;
        documents: any;
        applyUrl: any;
        sourceUrl: any;
        lastCheckedAt: any;
        createdAt: any;
        isPublished: boolean;
        saved: boolean;
    }>;
    update(id: string, dto: UpdateScholarshipDto): Promise<{
        _id: string;
        title: any;
        provider: any;
        providerType: any;
        description: any;
        levels: any;
        fields: any;
        destinationCountry: any;
        destinationCity: any;
        eligibleNationalities: any;
        coverage: any;
        deadline: string | null;
        daysLeft: number | null;
        language: any;
        requirements: any;
        documents: any;
        applyUrl: any;
        sourceUrl: any;
        lastCheckedAt: any;
        createdAt: any;
        isPublished: boolean;
        saved: boolean;
    }>;
    remove(id: string): Promise<{
        deleted: boolean;
    }>;
    list(req: any, q: ScholarshipQueryDto): Promise<{
        items: any;
        total: any;
        page: number;
        limit: number;
    }>;
    summary(req: any): Promise<{
        open: any;
        closingSoon: any;
        next: any;
    }>;
    saved(req: any): Promise<any>;
    detail(req: any, id: string): Promise<{
        _id: string;
        title: any;
        provider: any;
        providerType: any;
        description: any;
        levels: any;
        fields: any;
        destinationCountry: any;
        destinationCity: any;
        eligibleNationalities: any;
        coverage: any;
        deadline: string | null;
        daysLeft: number | null;
        language: any;
        requirements: any;
        documents: any;
        applyUrl: any;
        sourceUrl: any;
        lastCheckedAt: any;
        createdAt: any;
        isPublished: boolean;
        saved: boolean;
    }>;
    save(req: any, id: string): Promise<{
        saved: boolean;
    }>;
    unsave(req: any, id: string): Promise<{
        saved: boolean;
    }>;
}
export {};
