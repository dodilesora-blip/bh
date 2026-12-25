import { FastifyRequest } from 'fastify';
import { InsightsAdminService } from './(JWT-guarded)/insights-admin.service';
import { CreatePostDto, UpdatePostDto, SchedulePostDto, ReviewPostDto, QueryPostsDto, CreateCategoryDto, CreateAuthorProfileDto } from './dto/insights.dto';
export declare class InsightsAdminController {
    private readonly adminService;
    constructor(adminService: InsightsAdminService);
    findAll(query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    getStats(): Promise<{
        total: any;
        published: any;
        draft: any;
        review: any;
        scheduled: any;
        featured: any;
        trending: any;
        topPosts: any;
        recentActivity: any;
    }>;
    getAnalytics(params: any): Promise<{
        topByViews: any;
        recentPublished: any;
        viewsByCategory: any;
    }>;
    create(dto: CreatePostDto, req: any): Promise<any>;
    uploadCover(req: FastifyRequest): Promise<{
        url: any;
        publicId: any;
        width: any;
        height: any;
    }>;
    findOne(id: string): Promise<any>;
    update(id: string, dto: UpdatePostDto, req: any): Promise<any>;
    publish(id: string, req: any): Promise<any>;
    schedule(id: string, dto: SchedulePostDto, req: any): Promise<any>;
    feature(id: string, isFeatured: boolean, req: any): Promise<any>;
    review(id: string, dto: ReviewPostDto, req: any): Promise<any>;
    remove(id: string, req: any): Promise<{
        message: string;
    }>;
    backfillSlugs(): Promise<{
        fixed: number;
        skipped: number;
    }>;
    getCategories(): Promise<any>;
    createCategory(dto: CreateCategoryDto): Promise<any>;
    updateCategory(id: string, dto: Partial<CreateCategoryDto>): Promise<any>;
    deleteCategory(id: string): Promise<{
        message: string;
    }>;
    getAllTags(params: any): Promise<{
        data: any;
        meta: {
            total: any;
            page: any;
            limit: any;
        };
    }>;
    createTag(name: string): Promise<any>;
    deleteTag(id: string): Promise<{
        message: string;
    }>;
    getAuthors(params: any): Promise<{
        data: any;
        meta: {
            total: any;
            page: any;
            limit: any;
        };
    }>;
    createAuthor(dto: CreateAuthorProfileDto): Promise<any>;
    updateAuthor(id: string, dto: Partial<CreateAuthorProfileDto>): Promise<any>;
}
