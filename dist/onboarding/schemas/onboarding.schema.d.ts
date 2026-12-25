import { Document, Types } from 'mongoose';
export type OnboardingDocument = Onboarding & Document;
export interface PropertyPreferences {
    propertyType: string[];
    budget: {
        min: number;
        max: number;
        currency: string;
    };
    location: string[];
    bedrooms: number[];
    bathrooms: number[];
    features: string[];
}
export interface AgentPreferences {
    licenseNumber: string;
    agency: string;
    experience: number;
    specializations: string[];
    serviceAreas: string[];
}
export declare class Onboarding {
    userId: Types.ObjectId;
    isCompleted: boolean;
    currentStep: number;
    totalSteps: number;
    propertyPreferences?: PropertyPreferences;
    agentPreferences?: AgentPreferences;
    completedSteps: string[];
    completedAt?: Date;
    lastActivityAt: Date;
    welcomeEmailSent: boolean;
    completionEmailSent: boolean;
}
export declare const OnboardingSchema: mongoose.Schema<TClass>;
