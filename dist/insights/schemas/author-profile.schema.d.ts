import { Document, Types } from 'mongoose';
export type AuthorProfileDocument = AuthorProfile & Document;
export declare enum AuthorRole {
    ADMIN_EDITOR = "admin_editor",
    EDITOR = "editor",
    AGENT_AUTHOR = "agent_author",
    CONTRIBUTOR = "contributor"
}
export declare class AuthorProfile {
    user: Types.ObjectId;
    displayName: string;
    slug: string;
    bio: string;
    avatar: string;
    title: string;
    specialties: string[];
    social: {
        twitter: string;
        linkedin: string;
        website: string;
    };
    role: AuthorRole;
    isActive: boolean;
    publishedPostCount: number;
    totalViewCount: number;
}
export declare const AuthorProfileSchema: mongoose.Schema<TClass>;
