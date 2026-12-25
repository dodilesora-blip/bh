import { Document, Types } from 'mongoose';
export type LeadActivityDocument = LeadActivity & Document;
export declare class LeadActivity {
    userId: Types.ObjectId;
    sessionId: string;
    activityType: string;
    description?: string;
    metadata?: {
        propertyId?: string;
        propertyType?: string;
        city?: string;
        price?: number;
        filters?: Record<string, any>;
        message?: string;
        duration?: number;
        confidence?: number;
        [key: string]: any;
    };
    impactScore?: number;
    timestamp: Date;
    source?: string;
}
export declare const LeadActivitySchema: mongoose.Schema<TClass>;
export type ChatAnalyticsDocument = ChatAnalytics & Document;
export declare class ChatAnalytics {
    date: Date;
    period: string;
    totalSessions: number;
    totalMessages: number;
    uniqueUsers: number;
    guestSessions: number;
    authenticatedSessions: number;
    leadDistribution: {
        hot?: number;
        warm?: number;
        cold?: number;
    };
    conversions: number;
    conversionTypes?: Record<string, number>;
    avgMessagesPerSession?: number;
    avgSessionDuration?: number;
    avgResponseTime?: number;
    topCities?: Record<string, number>;
    topPropertyTypes?: Record<string, number>;
    priceRanges?: Record<string, number>;
    topKeywords: string[];
    propertiesShown: number;
    propertiesViewed: number;
    propertiesSaved: number;
    engagementRate?: number;
    bounceRate?: number;
    languageDistribution?: Record<string, number>;
    deviceDistribution?: Record<string, number>;
    customMetrics?: Record<string, any>;
}
export declare const ChatAnalyticsSchema: mongoose.Schema<TClass>;
export type ConversationSummaryDocument = ConversationSummary & Document;
export declare class ConversationSummary {
    sessionId: string;
    userId?: Types.ObjectId;
    summary: string;
    keyPoints: string[];
    userIntent?: {
        primary?: string;
        secondary?: string[];
        confidence?: number;
    };
    requirements?: {
        propertyType?: string;
        location?: string;
        budget?: {
            min?: number;
            max?: number;
        };
        bedrooms?: number;
        bathrooms?: number;
        mustHaves?: string[];
        niceToHaves?: string[];
    };
    userCategory: string;
    intentClarityScore?: number;
    recommendedAction?: string;
    tags: string[];
    generationType: string;
    lastUpdated: Date;
    sentiment?: {
        overall?: string;
        confidence?: number;
        keywords?: string[];
    };
}
export declare const ConversationSummarySchema: mongoose.Schema<TClass>;
export type SavedSearchDocument = SavedSearch & Document;
export declare class SavedSearch {
    userId: Types.ObjectId;
    sessionId?: string;
    name: string;
    filters: {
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
        [key: string]: any;
    };
    isActive: boolean;
    notificationsEnabled: boolean;
    notificationFrequency: string;
    lastNotifiedAt?: Date;
    matchCount: number;
    lastMatchAt?: Date;
    source: string;
    metadata?: {
        originalQuery?: string;
        confidence?: number;
        [key: string]: any;
    };
}
export declare const SavedSearchSchema: mongoose.Schema<TClass>;
export declare const schemas: {
    name: string;
    schema: mongoose.Schema<TClass>;
}[];
