import { Document, Types } from 'mongoose';
export declare class HostPlanState {
    userId: Types.ObjectId;
    welcomeBoostUsedAt?: Date;
    aiWriterLifetime: number;
    aiWriterMonthUses: number;
    aiWriterMonth?: string;
    trialUsedAt?: Date;
    trialPlan?: string;
    foundingClaimedAt?: Date;
    referralCode?: string;
    referredBy?: Types.ObjectId;
    referredAt?: Date;
    referralRewardedAt?: Date;
    referralRewards: number;
}
export type HostPlanStateDocument = HostPlanState & Document;
export declare const HostPlanStateSchema: mongoose.Schema<TClass>;
export declare class HostPlanCounter {
    _id: string;
    count: number;
}
export type HostPlanCounterDocument = HostPlanCounter & Document;
export declare const HostPlanCounterSchema: mongoose.Schema<TClass>;
