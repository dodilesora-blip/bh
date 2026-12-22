import { HostPlansService } from '../host-plans/host-plans.service';
import { Model, Types } from 'mongoose';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { UserDocument } from '../users/schemas/user.schema';
import { CoHost, CoHostDocument } from './schemas/co-host.schema';
export declare const MAX_CO_HOSTS_PER_LISTING = 5;
type Actor = {
    _id?: any;
    id?: any;
    role?: string;
};
export declare class CoHostsService {
    private readonly coHostModel;
    private readonly propertyModel;
    private readonly userModel;
    private readonly notifications;
    private readonly hostPlans?;
    private readonly logger;
    constructor(coHostModel: Model<CoHostDocument>, propertyModel: Model<PropertyDocument>, userModel: Model<UserDocument>, notifications: NotificationsService, hostPlans?: HostPlansService | undefined);
    isActive(userId: unknown, propertyId: unknown): Promise<boolean>;
    propertyIdsFor(userId: string): Promise<Types.ObjectId[]>;
    notifyCoHosts(propertyId: unknown, params: {
        type?: NotificationType;
        title: string;
        message: string;
        fr?: {
            title: string;
            message: string;
        };
        link: string;
        metadata?: Record<string, any>;
    }): Promise<void>;
    invite(owner: Actor, propertyId: string, contactRaw: string): Promise<CoHost>;
    forProperty(owner: Actor, propertyId: string): Promise<{
        _id: string;
        status: any;
        contact: any;
        name: any;
        profilePicture: any;
    }[]>;
    remove(user: Actor, id: string): Promise<void>;
    mine(user: Actor): Promise<{
        _id: string;
        status: any;
        property: any;
    }[]>;
    respond(user: Actor, id: string, accept: boolean): Promise<void>;
    private assertOwner;
    private findHostAccount;
    private phoneForms;
    private inviteExpired;
    private publicView;
    private findRow;
    private notify;
}
export {};
