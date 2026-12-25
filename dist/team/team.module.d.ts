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
export declare const AdminActionSchema: mongoose.Schema<TClass>;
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
        members: any;
    }>;
    private findByContact;
    private save;
    add(by: string, dto: AddMemberDto): Promise<any>;
    setAreas(by: string, userId: string, areas: string[]): Promise<any>;
    activity(page?: number, actorId?: string): Promise<{
        items: any;
        hasMore: boolean;
    }>;
}
export declare class TeamController {
    private readonly team;
    constructor(team: TeamService);
    list(): Promise<{
        areas: readonly ["listings", "users", "verification", "issues", "reports", "support", "finance_view", "finance_refunds", "students", "content", "essentials", "notifications", "publish_for_host"];
        refundLimit: number;
        members: any;
    }>;
    add(req: any, dto: AddMemberDto): Promise<any>;
    set(req: any, userId: string, dto: SetAreasDto): Promise<any>;
    remove(req: any, userId: string): Promise<any>;
    activity(page?: string, userId?: string): Promise<{
        items: any;
        hasMore: boolean;
    }>;
}
export declare class TeamModule {
}
export {};
