import { Model } from 'mongoose';
import { FeedbackDocument } from './feedback.schema';
import { NotificationsService } from '../notifications/notifications.service';
export interface FeedbackInput {
    rating?: number;
    category?: string;
    message: string;
    device?: string;
}
export declare class FeedbackService {
    private readonly feedbackModel;
    private readonly notifications;
    private readonly logger;
    constructor(feedbackModel: Model<FeedbackDocument>, notifications: NotificationsService);
    create(input: FeedbackInput, user?: {
        _id?: any;
        name?: string;
    } | null): Promise<{
        received: true;
    }>;
}
