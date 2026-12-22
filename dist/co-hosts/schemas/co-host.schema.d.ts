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
export declare const CoHostSchema: import("mongoose").Schema<CoHost, import("mongoose").Model<CoHost, any, any, any, Document<unknown, any, CoHost, any, {}> & CoHost & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, CoHost, Document<unknown, {}, import("mongoose").FlatRecord<CoHost>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<CoHost> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
