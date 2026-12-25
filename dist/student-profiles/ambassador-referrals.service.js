"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AmbassadorReferralsService_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AmbassadorReferralsService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const student_profile_schema_1 = require("./schemas/student-profile.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const student_profiles_service_1 = require("./student-profiles.service");
const wallet_service_1 = require("../payments/services/wallet.service");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const DEFAULT_REWARD_XAF = 2000;
let AmbassadorReferralsService = AmbassadorReferralsService_1 = class AmbassadorReferralsService {
    profileModel;
    userModel;
    profiles;
    wallet;
    notifications;
    logger = new common_1.Logger(AmbassadorReferralsService_1.name);
    reward;
    constructor(profileModel, userModel, profiles, wallet, notifications, config) {
        this.profileModel = profileModel;
        this.userModel = userModel;
        this.profiles = profiles;
        this.wallet = wallet;
        this.notifications = notifications;
        const set = Number(config.get('AMBASSADOR_REWARD_XAF'));
        this.reward = Number.isFinite(set) && set >= 0 && config.get('AMBASSADOR_REWARD_XAF') !== undefined ? set : DEFAULT_REWARD_XAF;
    }
    async useCode(userId, rawCode) {
        const code = String(rawCode ?? '').trim().toUpperCase();
        if (!/^[A-Z0-9-]{3,20}$/.test(code))
            throw new common_1.BadRequestException('Enter a valid ambassador code.');
        const profile = await this.profileModel.findOne({ ambassadorCode: code, isAmbassador: true }).select('userId').lean().exec();
        if (!profile)
            throw new common_1.NotFoundException('No campus ambassador uses this code.');
        if (String(profile.userId) === String(userId))
            throw new common_1.BadRequestException('You can’t use your own code.');
        const res = await this.userModel.updateOne({ _id: new mongoose_2.Types.ObjectId(userId), referredByAmbassador: { $exists: false } }, { $set: { referredByAmbassador: profile._id, referredAt: new Date() } });
        if (!res.modifiedCount)
            throw new common_1.ConflictException('You’ve already used an ambassador code.');
        const ambassador = await this.userModel.findById(profile.userId).select('name').lean().exec();
        return { ambassadorName: String(ambassador?.name ?? '').split(' ')[0] || 'your ambassador' };
    }
    async myReferrer(userId) {
        const me = await this.userModel.findById(userId).select('referredByAmbassador').lean().exec();
        if (!me?.referredByAmbassador)
            return null;
        const profile = await this.profileModel.findById(me.referredByAmbassador).select('ambassadorCode userId').lean().exec();
        if (!profile)
            return null;
        const ambassador = await this.userModel.findById(profile.userId).select('name').lean().exec();
        return { code: profile.ambassadorCode, ambassadorName: String(ambassador?.name ?? '').split(' ')[0] };
    }
    async referralsOf(ambassadorUserId) {
        const profile = await this.profileModel.findOne({ userId: new mongoose_2.Types.ObjectId(ambassadorUserId) }).select('_id').lean().exec();
        if (!profile)
            return [];
        const users = await this.userModel
            .find({ referredByAmbassador: profile._id })
            .select('name referredAt referralRewardedAt')
            .sort({ referredAt: -1 })
            .limit(200)
            .lean()
            .exec();
        return users.map((u) => ({
            name: String(u.name ?? '').split(' ')[0] || '—',
            joinedAt: u.referredAt,
            rewarded: !!u.referralRewardedAt,
        }));
    }
    get rewardAmount() {
        return this.reward;
    }
    async rewardTenants(leaseId, tenantUserIds) {
        if (this.reward <= 0)
            return 0;
        let paid = 0;
        for (const tenantId of tenantUserIds) {
            let claimedId = null;
            try {
                const claimed = await this.userModel.findOneAndUpdate({ _id: new mongoose_2.Types.ObjectId(tenantId), referredByAmbassador: { $exists: true }, referralRewardedAt: { $exists: false } }, { $set: { referralRewardedAt: new Date() } }, { new: true }).select('referredByAmbassador name').lean().exec();
                if (!claimed)
                    continue;
                claimedId = claimed._id;
                const profile = await this.profileModel.findById(claimed.referredByAmbassador).select('userId isAmbassador').lean().exec();
                if (!profile?.isAmbassador)
                    continue;
                await this.wallet.creditWallet(String(profile.userId), this.reward, `Ambassador reward: ${String(claimed.name ?? '').split(' ')[0] || 'a referred student'} signed a lease`, `AMB-${leaseId}-${tenantId}`);
                await this.profiles.creditAmbassadorEarning(String(profile._id), this.reward, 'student');
                paid++;
                await this.notifications.create({
                    userId: String(profile.userId),
                    type: notification_schema_1.NotificationType.SYSTEM,
                    title: 'You earned an ambassador reward',
                    message: `${this.reward.toLocaleString('en-US')} XAF is in your wallet: someone you referred signed a lease.`,
                    link: '/student/ambassador',
                    metadata: { leaseId },
                }, {
                    title: 'Vous avez gagné une récompense ambassadeur',
                    message: `${this.reward.toLocaleString('fr-FR')} XAF sont dans votre portefeuille : une personne que vous avez parrainée a signé un bail.`,
                }).catch(() => undefined);
            }
            catch (err) {
                this.logger.error(`Ambassador reward for tenant ${tenantId} (lease ${leaseId}) failed: ${err?.message}`);
                if (claimedId)
                    await this.userModel.updateOne({ _id: claimedId }, { $unset: { referralRewardedAt: 1 } }).catch(() => undefined);
            }
        }
        return paid;
    }
};
exports.AmbassadorReferralsService = AmbassadorReferralsService;
exports.AmbassadorReferralsService = AmbassadorReferralsService = AmbassadorReferralsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(student_profile_schema_1.StudentProfile.name)),
    __param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, student_profiles_service_1.StudentProfilesService,
        wallet_service_1.WalletService,
        notifications_service_1.NotificationsService,
        config_1.ConfigService])
], AmbassadorReferralsService);
//# sourceMappingURL=ambassador-referrals.service.js.map