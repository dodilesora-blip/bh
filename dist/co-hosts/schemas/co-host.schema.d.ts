import { Document, Types } from 'mongoose';
export type CoHostDocument = CoHost & Document;
export declare enum CoHostStatus {
    PENDING = "pending",
    ACTIVE = "active",
    DECLINED = "declined",
    REMOVED = "removed"
}
export declare class CoHost {
    propertyId: Types.ObjectId;
    invitedBy: Types.ObjectId;
    userId: Types.ObjectId;
    contact: string;
    status: CoHostStatus;
    open: boolean;
    respondedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const CoHostSchema: mongoose.Schema<TClass>;
