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
export declare const HostPlanStateSchema: import("mongoose").Schema<HostPlanState, import("mongoose").Model<HostPlanState, any, any, any, Document<unknown, any, HostPlanState, any, {}> & HostPlanState & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, HostPlanState, Document<unknown, {}, import("mongoose").FlatRecord<HostPlanState>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<HostPlanState> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class HostPlanCounter {
    _id: string;
    count: number;
}
export type HostPlanCounterDocument = HostPlanCounter & Document;
export declare const HostPlanCounterSchema: import("mongoose").Schema<HostPlanCounter, import("mongoose").Model<HostPlanCounter, any, any, any, Document<unknown, any, HostPlanCounter, any, {}> & HostPlanCounter & Required<{
    _id: string;
}> & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, HostPlanCounter, Document<unknown, {}, import("mongoose").FlatRecord<HostPlanCounter>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<HostPlanCounter> & Required<{
    _id: string;
}> & {
    __v: number;
}>;
