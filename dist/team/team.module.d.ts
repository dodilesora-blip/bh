import { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { HydratedDocument, Model, Types } from 'mongoose';
import { Observable } from 'rxjs';
import { UserDocument } from '../users/schemas/user.schema';
export declare class AdminAction {
    actorId: Types.ObjectId;
    actorName?: string;
    actorKind: 'owner' | 'team';
    method: string;
    path: string;
    areas: string[];
    ok: boolean;
    status?: number;
    createdAt?: Date;
}
export type AdminActionDocument = HydratedDocument<AdminAction>;
export declare const AdminActionSchema: import("mongoose").Schema<AdminAction, Model<AdminAction, any, any, any, import("mongoose").Document<unknown, any, AdminAction, any, {}> & AdminAction & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, AdminAction, import("mongoose").Document<unknown, {}, import("mongoose").FlatRecord<AdminAction>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<AdminAction> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class AdminActionInterceptor implements NestInterceptor {
    private readonly reflector;
    private readonly actions;
    private readonly logger;
    constructor(reflector: Reflector, actions: Model<AdminActionDocument>);
    intercept(context: ExecutionContext, next: CallHandler): Observable<any>;
}
declare class AddMemberDto {
    contact: string;
    areas: string[];
}
declare class SetAreasDto {
    areas: string[];
}
export declare class TeamService {
    private readonly users;
    private readonly actions;
    constructor(users: Model<UserDocument>, actions: Model<AdminActionDocument>);
    private clean;
    list(): Promise<{
        areas: readonly ["listings", "users", "verification", "issues", "reports", "support", "finance_view", "finance_refunds", "students", "content", "essentials", "notifications", "publish_for_host"];
        refundLimit: number;
        members: (import("mongoose").FlattenMaps<UserDocument> & Required<{
            _id: Types.ObjectId;
        }> & {
            __v: number;
        })[];
    }>;
    private findByContact;
    private save;
    add(by: string, dto: AddMemberDto): Promise<(import("mongoose").FlattenMaps<UserDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    setAreas(by: string, userId: string, areas: string[]): Promise<(import("mongoose").FlattenMaps<UserDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    activity(page?: number, actorId?: string): Promise<{
        items: (import("mongoose").FlattenMaps<import("mongoose").Document<unknown, {}, AdminAction, {}, {}> & AdminAction & {
            _id: Types.ObjectId;
        } & {
            __v: number;
        }> & Required<{
            _id: Types.ObjectId;
        }>)[];
        hasMore: boolean;
    }>;
}
export declare class TeamController {
    private readonly team;
    constructor(team: TeamService);
    list(): Promise<{
        areas: readonly ["listings", "users", "verification", "issues", "reports", "support", "finance_view", "finance_refunds", "students", "content", "essentials", "notifications", "publish_for_host"];
        refundLimit: number;
        members: (import("mongoose").FlattenMaps<UserDocument> & Required<{
            _id: Types.ObjectId;
        }> & {
            __v: number;
        })[];
    }>;
    add(req: any, dto: AddMemberDto): Promise<(import("mongoose").FlattenMaps<UserDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    set(req: any, userId: string, dto: SetAreasDto): Promise<(import("mongoose").FlattenMaps<UserDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    remove(req: any, userId: string): Promise<(import("mongoose").FlattenMaps<UserDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    activity(page?: string, userId?: string): Promise<{
        items: (import("mongoose").FlattenMaps<import("mongoose").Document<unknown, {}, AdminAction, {}, {}> & AdminAction & {
            _id: Types.ObjectId;
        } & {
            __v: number;
        }> & Required<{
            _id: Types.ObjectId;
        }>)[];
        hasMore: boolean;
    }>;
}
export declare class TeamModule {
}
export {};
