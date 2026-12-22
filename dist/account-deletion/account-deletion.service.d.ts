import { Connection, Model } from 'mongoose';
import '../utils/cloudinary';
import { AppleAuth } from '../auth/apple-auth';
import { EmailService } from '../email/email.service';
import { UserDocument } from '../users/schemas/user.schema';
export declare const DELETED_NAME = "Deleted user";
export type DeletionBlocker = 'trips' | 'guests' | 'held_money' | 'balance' | 'withdrawal' | 'leases' | 'orders' | 'shop_orders' | 'admin';
export interface DeletionCheck {
    blockers: {
        code: DeletionBlocker;
        count?: number;
        amount?: number;
    }[];
    needsPassword: boolean;
    forfeits: number;
    hasPlan: boolean;
}
export declare class AccountDeletionService {
    private readonly connection;
    private readonly userModel;
    private readonly appleAuth;
    private readonly email;
    private readonly logger;
    constructor(connection: Connection, userModel: Model<UserDocument>, appleAuth: AppleAuth, email: EmailService);
    private model;
    private count;
    check(userId: string): Promise<DeletionCheck>;
    remove(userId: string, dto: {
        password?: string;
        confirm?: boolean;
    }): Promise<{
        message: string;
    }>;
    private closeAccount;
    private step;
    private clearRelated;
}
export declare function cloudinaryId(url?: string | null): string | null;
