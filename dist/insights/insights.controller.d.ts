import { InsightsService } from './(JWT-guarded)/insights.service';
import { QueryPostsDto } from './dto/insights.dto';
export declare class InsightsController {
    private readonly insightsService;
    constructor(insightsService: InsightsService);
    findAll(query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    featured(limit?: number): Promise<any>;
    trending(limit?: number): Promise<any>;
    search(q: string, query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    getCategories(): Promise<any>;
    popularTags(limit?: number): Promise<any>;
    marketInsights(query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    byCategory(slug: string, query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    byTag(slug: string, query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    authorPage(slug: string, query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
        author: any;
    }>;
    neighborhoodGuide(slug: string): Promise<{
        city: string;
        posts: any;
    }>;
    findOne(slug: string): Promise<any>;
    related(slug: string, limit?: number): Promise<any[]>;
    submitDraft(dto: any, req: any): Promise<any>;
    mySubmissions(query: QueryPostsDto, req: any): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
}
