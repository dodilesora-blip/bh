import { Model } from 'mongoose';
import { CommunityPostDocument, PostCategory } from './schemas/community-post.schema';
import { UserDocument } from '../users/schemas/user.schema';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
export declare class CommunityService {
    private readonly postModel;
    private readonly userModel;
    constructor(postModel: Model<CommunityPostDocument>, userModel: Model<UserDocument>);
    createPost(dto: CreatePostDto, reqUser: any): Promise<CommunityPostDocument>;
    private ensureUniqueSlug;
    findAllPosts(filters: {
        category?: PostCategory;
        tag?: string;
        pinned?: boolean;
        authorId?: string;
        search?: string;
    }, options: {
        page: number;
        limit: number;
        sortBy: string;
        sortOrder: 'asc' | 'desc';
    }): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    findPostBySlug(slug: string): Promise<CommunityPostDocument>;
    findPostById(id: string): Promise<CommunityPostDocument>;
    getPostReplies(postId: string, options: {
        page: number;
        limit: number;
    }): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: any;
            totalPages: number;
        };
    }>;
    getPostsByAuthor(userId: string, options: {
        page: number;
        limit: number;
        sortOrder: 'asc' | 'desc';
    }): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    getAuthorProfile(userId: string): Promise<{
        user: any;
        communityStats: {
            totalPosts: any;
            totalLikes: any;
        };
    }>;
    updatePost(id: string, dto: UpdatePostDto, reqUser: any): Promise<CommunityPostDocument>;
    pinPost(id: string, pinned: boolean): Promise<CommunityPostDocument>;
    toggleLike(postId: string, reqUser: any): Promise<{
        liked: boolean;
        likes: number;
    }>;
    incrementViews(postId: string): Promise<void>;
    deletePost(id: string, reqUser: any): Promise<void>;
    hardDelete(id: string): Promise<void>;
    getStats(): Promise<{
        totalUsers: any;
        totalPosts: any;
        topContributors: any;
    }>;
    flagPost(postId: string, reqUser: any): Promise<{
        flagged: boolean;
    }>;
    getFlaggedPosts(query: {
        page?: number;
        limit?: number;
    }): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    unflagPost(postId: string): Promise<any>;
    private assertOwnerOrAdmin;
}
