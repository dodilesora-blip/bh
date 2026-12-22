import { Model } from 'mongoose';
import { UserDocument } from '../users/schemas/user.schema';
import { PropertyDocument } from './schemas/property.schema';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email/email.service';
import { NotificationsService } from '../notifications/notifications.service';
export declare function normalizeCameroonPhone(raw: string): string;
export interface HostForListing {
    id: string;
    name: string;
    email?: string;
    phoneNumber: string;
    role: string;
    created: boolean;
    upgraded: boolean;
}
export declare class HostOnboardingService {
    private readonly userModel;
    private readonly propertyModel;
    private readonly usersService;
    private readonly emailService;
    private readonly notifications;
    private readonly logger;
    constructor(userModel: Model<UserDocument>, propertyModel: Model<PropertyDocument>, usersService: UsersService, emailService: EmailService, notifications: NotificationsService);
    findOrCreateHost(input: {
        name?: string;
        email?: string;
        phoneNumber: string;
        role?: 'host' | 'landlord';
    }): Promise<HostForListing>;
    sendToHost(propertyId: string, admin: {
        _id?: any;
        id?: any;
    }): Promise<{
        notified: boolean;
        emailed: boolean;
    }>;
    awaitingConfirmation(): Promise<any[]>;
}
