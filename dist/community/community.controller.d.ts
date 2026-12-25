import { CommunityService } from './community.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
export declare class CommunityController {
    private readonly communityService;
    constructor(communityService: CommunityService);
    findAll(query: any): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    createPost(dto: CreatePostDto, req: any): Promise<any>;
    findBySlug(slug: string): Promise<any>;
    findById(id: string): Promise<any>;
    update(id: string, dto: UpdatePostDto, req: any): Promise<any>;
    remove(id: string, req: any): Promise<void>;
    toggleLike(id: string, req: any): Promise<{
        liked: boolean;
        likes: number;
    }>;
    incrementView(id: string): Promise<void>;
    getReplies(id: string, query: any): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: any;
            totalPages: number;
        };
    }>;
    pinPost(id: string, pinned: string): Promise<any>;
    hardDelete(id: string): Promise<void>;
    getStats(): Promise<{
        totalUsers: any;
        totalPosts: any;
        topContributors: any;
    }>;
    getFlaggedPosts(query: any): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    flagPost(id: string, req: any): Promise<{
        flagged: boolean;
    }>;
    unflagPost(id: string): Promise<any>;
    getAuthorProfile(userId: string): Promise<{
        user: any;
        communityStats: {
            totalPosts: any;
            totalLikes: any;
        };
    }>;
    getAuthorPosts(userId: string, query: any): Promise<{
        data: any;
        meta: {
            total: any;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
}
