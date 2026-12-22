import { Model } from 'mongoose';
import { UserDocument } from '../users/schemas/user.schema';
import { PushNotificationsService } from './push-notifications.service';
type Lang = 'en' | 'fr';
export declare const COMEBACK_TEXT: Record<Lang, {
    unreadTitle: (n: number) => string;
    unreadBody: string;
    newTitle: (n: number, city: string) => string;
    newBody: string;
    generic: Array<{
        title: string;
        body: string;
    }>;
}>;
export declare function comebackMessage(lang: Lang, facts: {
    unread: number;
    newHomes: number;
    city?: string;
    seed: number;
}): {
    title: string;
    body: string;
    route: string;
    kind: 'unread' | 'new_homes' | 'generic';
};
export declare class ComebackScheduler {
    private userModel;
    private propertyModel;
    private push;
    private readonly logger;
    private running;
    constructor(userModel: Model<UserDocument>, propertyModel: Model<any>, push: PushNotificationsService);
    run(): Promise<void>;
    sendBatch(now?: Date): Promise<number>;
    private sendOne;
    private unreadMessages;
    private newHomesIn;
}
export {};
