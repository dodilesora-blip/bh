import { OnModuleInit } from '@nestjs/common';
import { Model } from 'mongoose';
import { UserDocument } from '../users/schemas/user.schema';
import { DevicesService } from '../devices/devices.service';
export declare class PushNotificationsService implements OnModuleInit {
    private userModel;
    private devicesService;
    private readonly logger;
    private expo;
    private ExpoClass;
    constructor(userModel: Model<UserDocument>, devicesService: DevicesService);
    onModuleInit(): Promise<void>;
    private unreadTotal;
    sendMany(phones: {
        userId: string;
        token: string;
    }[], payload: {
        title: string;
        body: string;
        data?: Record<string, any>;
    }, pause?: (ms: number) => Promise<void>): Promise<{
        tickets: {
            id: string;
            token: string;
        }[];
        failed: number;
        gone: number;
        why?: string;
        unreachable?: boolean;
    }>;
    receipts(tickets: {
        id: string;
        token: string;
    }[]): Promise<{
        failed: number;
        gone: number;
        why?: string;
        unknown: {
            id: string;
            token: string;
        }[];
    }>;
    sendToUser(userId: string, payload: {
        title: string;
        body: string;
        data?: Record<string, any>;
        image?: string;
        badge?: number;
    }): Promise<void>;
    private checkReceipts;
}
