import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { StudentProfileDocument } from './schemas/student-profile.schema';
import { UserDocument } from '../users/schemas/user.schema';
import { StudentProfilesService } from './student-profiles.service';
import { WalletService } from '../payments/services/wallet.service';
import { NotificationsService } from '../notifications/notifications.service';
export declare class AmbassadorReferralsService {
    private readonly profileModel;
    private readonly userModel;
    private readonly profiles;
    private readonly wallet;
    private readonly notifications;
    private readonly logger;
    private readonly reward;
    constructor(profileModel: Model<StudentProfileDocument>, userModel: Model<UserDocument>, profiles: StudentProfilesService, wallet: WalletService, notifications: NotificationsService, config: ConfigService);
    useCode(userId: string, rawCode: string): Promise<{
        ambassadorName: string;
    }>;
    myReferrer(userId: string): Promise<{
        code: string;
        ambassadorName: string;
    } | null>;
    referralsOf(ambassadorUserId: string): Promise<{
        name: string;
        joinedAt: Date;
        rewarded: boolean;
    }[]>;
    get rewardAmount(): number;
    rewardTenants(leaseId: string, tenantUserIds: string[]): Promise<number>;
}
