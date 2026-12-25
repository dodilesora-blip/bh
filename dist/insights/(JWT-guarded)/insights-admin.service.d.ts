import { Model } from 'mongoose';
import { PostDocument } from '../schemas/post.schema';
import { CategoryDocument } from '../schemas/category.schema';
import { TagDocument } from '../schemas/tag.schema';
import { AuthorProfileDocument } from '../schemas/author-profile.schema';
import { CreatePostDto, UpdatePostDto, SchedulePostDto, ReviewPostDto, QueryPostsDto, CreateCategoryDto, CreateAuthorProfileDto } from '../dto/insights.dto';
import { InsightsSeoService } from './insights-seo.service';
export declare class InsightsAdminService {
    private postModel;
    private categoryModel;
    private tagModel;
    private authorModel;
    private seoService;
    constructor(postModel: Model<PostDocument>, categoryModel: Model<CategoryDocument>, tagModel: Model<TagDocument>, authorModel: Model<AuthorProfileDocument>, seoService: InsightsSeoService);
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
    findById(id: string): Promise<any>;
    create(dto: CreatePostDto, editorUserId: string): Promise<any>;
    update(id: string, dto: UpdatePostDto, editorUserId: string): Promise<any>;
    publish(id: string, editorUserId: string): Promise<any>;
    schedule(id: string, dto: SchedulePostDto, editorUserId: string): Promise<any>;
    toggleFeatured(id: string, isFeatured: boolean, editorUserId: string): Promise<any>;
    reviewSubmission(id: string, dto: ReviewPostDto, editorUserId: string): Promise<any>;
    delete(id: string, editorUserId: string): Promise<{
        message: string;
    }>;
    backfillSlugs(): Promise<{
        fixed: number;
        skipped: number;
    }>;
    uploadCover(file: Express.Multer.File): Promise<{
        url: any;
        publicId: any;
        width: any;
        height: any;
    }>;
    getAnalytics(params: any): Promise<{
        topByViews: any;
        recentPublished: any;
        viewsByCategory: any;
    }>;
    createCategory(dto: CreateCategoryDto): Promise<any>;
    updateCategory(id: string, dto: Partial<CreateCategoryDto>): Promise<any>;
    deleteCategory(id: string): Promise<{
        message: string;
    }>;
    getAllCategories(): Promise<any>;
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
    createAuthorProfile(dto: CreateAuthorProfileDto): Promise<any>;
    updateAuthorProfile(id: string, dto: Partial<CreateAuthorProfileDto>): Promise<any>;
}
