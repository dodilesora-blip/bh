import { Model } from 'mongoose';
import { PostDocument } from '../schemas/post.schema';
import { CategoryDocument } from '../schemas/category.schema';
import { TagDocument } from '../schemas/tag.schema';
import { AuthorProfileDocument } from '../schemas/author-profile.schema';
import { CreatePostDto, QueryPostsDto } from '../dto/insights.dto';
import { InsightsSeoService } from './insights-seo.service';
import { InsightsRecommendationService } from './insights-recommendation.service';
export declare class InsightsService {
    private postModel;
    private categoryModel;
    private tagModel;
    private authorModel;
    private seoService;
    private recommendationService;
    constructor(postModel: Model<PostDocument>, categoryModel: Model<CategoryDocument>, tagModel: Model<TagDocument>, authorModel: Model<AuthorProfileDocument>, seoService: InsightsSeoService, recommendationService: InsightsRecommendationService);
    findPublished(query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    findFeatured(limit?: number): Promise<any>;
    findTrending(limit?: number): Promise<any>;
    findBySlug(slug: string): Promise<any>;
    getRelated(slug: string, limit?: number): Promise<any[]>;
    findByCategory(categorySlug: string, query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    findByTag(tagSlug: string, query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    getAuthorWithPosts(authorSlug: string, query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
        author: any;
    }>;
    getNeighborhoodGuide(neighborhoodSlug: string): Promise<{
        city: string;
        posts: any;
    }>;
    getMarketInsights(query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    searchInsights(q: string, params: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    getCategories(): Promise<any>;
    getPopularTags(limit?: number): Promise<any>;
    submitDraft(userId: string, createPostDto: CreatePostDto): Promise<any>;
    getMySubmissions(userId: string, query: QueryPostsDto): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    publishScheduledPosts(): Promise<void>;
}
