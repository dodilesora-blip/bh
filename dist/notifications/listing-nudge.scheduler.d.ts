import { Model } from 'mongoose';
import { UserDocument } from '../users/schemas/user.schema';
import { PushNotificationsService } from './push-notifications.service';
export declare class ListingNudgeScheduler {
    private userModel;
    private propertyModel;
    private bookingModel;
    private push;
    private readonly logger;
    private running;
    constructor(userModel: Model<UserDocument>, propertyModel: Model<any>, bookingModel: Model<any>, push: PushNotificationsService);
    run(): Promise<void>;
    sendBatch(now?: Date): Promise<number>;
    private nudgeOne;
    private bookingsPerCity;
}
