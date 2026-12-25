import { Document, Types } from 'mongoose';
import { MatchStatus } from './roommate-profile.schema';
export type RoommateMatchDocument = RoommateMatch & Document;
export declare class RoommateMatch {
    initiatorId: Types.ObjectId;
    receiverId: Types.ObjectId;
    initiatorProfileId: Types.ObjectId;
    receiverProfileId: Types.ObjectId;
    status: MatchStatus;
    compatibilityScore: number;
    chatRoomId?: Types.ObjectId;
    matchedAt?: Date;
    expiresAt: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const RoommateMatchSchema: mongoose.Schema<TClass>;
