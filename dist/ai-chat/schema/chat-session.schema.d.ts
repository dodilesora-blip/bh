import { Document, Types } from 'mongoose';
export type ChatSessionDocument = ChatSession & Document;
export declare class ChatMessage {
    role: string;
    content: string;
    timestamp: Date;
    properties?: any[];
    filters?: Record<string, any>;
    confidence?: number;
    method?: string;
}
export declare const ChatMessageSchema: mongoose.Schema<TClass>;
export declare class LeadScore {
    score: number;
    classification: string;
    priority: string;
    signals: string[];
    nextAction?: string;
    calculatedAt: Date;
    history?: Array<{
        score: number;
        classification: string;
        timestamp: Date;
    }>;
}
export declare const LeadScoreSchema: mongoose.Schema<TClass>;
export declare class PropertySearchFilters {
    propertyType?: string;
    listingType?: string;
    city?: string;
    neighborhood?: string;
    minPrice?: number;
    maxPrice?: number;
    bedrooms?: number;
    bathrooms?: number;
    minArea?: number;
    maxArea?: number;
    furnished?: boolean;
    amenities?: string[];
    status?: string;
    additional?: Record<string, any>;
}
export declare const PropertySearchFiltersSchema: mongoose.Schema<TClass>;
export declare class SessionMetadata {
    userAgent?: string;
    ipAddress?: string;
    device?: string;
    platform?: string;
    language?: string;
    referrer?: string;
    location?: {
        country?: string;
        city?: string;
        timezone?: string;
    };
}
export declare const SessionMetadataSchema: mongoose.Schema<TClass>;
export declare class ConversationContext {
    primaryIntent?: string;
    topicsDiscussed: string[];
    propertiesViewed: string[];
    propertiesSaved: string[];
    questionsAsked: number;
    refinements: number;
    mentionedBudget: boolean;
    mentionedTimeframe: boolean;
    askedForViewing: boolean;
    askedForAgent: boolean;
    preferredLanguage?: string;
    userPreferences?: Record<string, any>;
}
export declare const ConversationContextSchema: mongoose.Schema<TClass>;
export declare class ChatSession {
    sessionId: string;
    userId?: Types.ObjectId;
    userType: string;
    messages: ChatMessage[];
    currentFilters?: PropertySearchFilters;
    leadScore?: LeadScore;
    context: ConversationContext;
    metadata?: SessionMetadata;
    status: string;
    lastActiveAt: Date;
    convertedAt?: Date;
    conversionType?: string;
    messageCount: number;
    propertiesShown: number;
    isTestSession: boolean;
    analytics?: {
        avgResponseTime?: number;
        totalDuration?: number;
        bounceRate?: number;
        engagementScore?: number;
    };
    tags: string[];
    notes?: string;
    expiresAt?: Date;
}
export declare const ChatSessionSchema: mongoose.Schema<TClass>;
