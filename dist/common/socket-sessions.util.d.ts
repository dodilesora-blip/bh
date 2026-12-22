import { Logger } from '@nestjs/common';
import { Model } from 'mongoose';
export declare const SESSION_FIELDS = "isActive sessions.id sessions.isActive sessions.expiresAt";
export declare function hasLiveSession(user: any, sessionId?: string): boolean;
export declare function sessionIsLive(userModel: Model<any>, userId?: string, sessionId?: string): Promise<boolean>;
export declare function startSessionSweep(opts: {
    getServer: () => any;
    userModel: Model<any>;
    sessionOf: (socket: any) => {
        userId?: string;
        sessionId?: string;
    };
    logger: Logger;
    everyMs?: number;
}): NodeJS.Timeout;
