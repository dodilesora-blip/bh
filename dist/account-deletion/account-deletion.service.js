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
var AccountDeletionService_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AccountDeletionService = exports.DELETED_NAME = void 0;
exports.cloudinaryId = cloudinaryId;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const bcrypt = require("bcrypt");
const cloudinary_1 = require("cloudinary");
require("../utils/cloudinary");
const apple_auth_1 = require("../auth/apple-auth");
const email_service_1 = require("../email/email.service");
const user_schema_1 = require("../users/schemas/user.schema");
exports.DELETED_NAME = 'Deleted user';
const MIN_WITHDRAWAL = 5_000;
let AccountDeletionService = AccountDeletionService_1 = class AccountDeletionService {
    connection;
    userModel;
    appleAuth;
    email;
    logger = new common_1.Logger(AccountDeletionService_1.name);
    constructor(connection, userModel, appleAuth, email) {
        this.connection = connection;
        this.userModel = userModel;
        this.appleAuth = appleAuth;
        this.email = email;
    }
    model(name) {
        return this.connection.models[name] ?? null;
    }
    async count(name, filter) {
        const m = this.model(name);
        if (!m)
            throw new Error(`Model ${name} is not registered`);
        return m.countDocuments(filter).exec();
    }
    async check(userId) {
        const user = await this.userModel.findById(userId).select('+password role deletedAt').lean().exec();
        if (!user || user.deletedAt)
            throw new common_1.NotFoundException('User not found');
        const me = new mongoose_2.Types.ObjectId(userId);
        const now = new Date();
        const open = { status: { $in: ['pending', 'confirmed'] }, checkOut: { $gte: now } };
        const shop = await this.model('EssShop')?.findOne({ ownerId: me }).select('_id').lean().exec();
        const wallet = await this.model('Wallet')?.findOne({ userId: me }).select('balance pendingBalance').lean().exec();
        const openPart = { $in: ['placed', 'accepted', 'packed', 'out', 'disputed'] };
        const [trips, guests, withdrawals, leases, orders, shopOrders, plans] = await Promise.all([
            this.count('Booking', { guestId: me, ...open }),
            this.count('Booking', { hostId: me, ...open }),
            this.count('Transaction', { userId: me, type: 'wallet_withdrawal', status: 'pending' }),
            this.count('DigitalLease', { landlordUserId: me, status: { $in: ['active', 'pending_tenant'] } }),
            this.count('EssOrder', { userId: me, status: 'paid', 'parts.status': openPart }),
            shop
                ? this.count('EssOrder', {
                    status: 'paid',
                    parts: { $elemMatch: { shopId: shop._id, $or: [{ status: openPart }, { 'payout.status': { $in: ['held', 'ready'] } }] } },
                })
                : Promise.resolve(0),
            this.count('Subscription', { userId: me, status: { $in: ['active', 'scheduled'] }, endDate: { $gt: now } }),
        ]);
        const balance = Math.max(0, Math.floor(wallet?.balance ?? 0));
        const held = Math.max(0, Math.floor(wallet?.pendingBalance ?? 0));
        const blockers = [];
        if (user.role === user_schema_1.UserRole.ADMIN)
            blockers.push({ code: 'admin' });
        if (trips)
            blockers.push({ code: 'trips', count: trips });
        if (guests)
            blockers.push({ code: 'guests', count: guests });
        if (held)
            blockers.push({ code: 'held_money', amount: held });
        if (balance >= MIN_WITHDRAWAL)
            blockers.push({ code: 'balance', amount: balance });
        if (withdrawals)
            blockers.push({ code: 'withdrawal', count: withdrawals });
        if (leases)
            blockers.push({ code: 'leases', count: leases });
        if (orders)
            blockers.push({ code: 'orders', count: orders });
        if (shopOrders)
            blockers.push({ code: 'shop_orders', count: shopOrders });
        return {
            blockers,
            needsPassword: !!user.password,
            forfeits: balance > 0 && balance < MIN_WITHDRAWAL ? balance : 0,
            hasPlan: plans > 0,
        };
    }
    async remove(userId, dto) {
        const user = await this.userModel.findById(userId).select('+password +appleRefreshToken').exec();
        if (!user || user.deletedAt)
            throw new common_1.NotFoundException('User not found');
        if (user.password) {
            if (!dto.password || !(await bcrypt.compare(dto.password, user.password))) {
                throw new common_1.BadRequestException({ message: 'Incorrect password', code: 'WRONG_PASSWORD' });
            }
        }
        else if (dto.confirm !== true) {
            throw new common_1.BadRequestException('Confirm that you want to delete your account');
        }
        const { blockers } = await this.check(userId);
        if (blockers.length) {
            throw new common_1.ConflictException({ message: 'Some things have to be settled first', code: 'DELETION_BLOCKED', blockers });
        }
        const { email, name, profilePicture, appleRefreshToken, appLanguage } = user;
        const documents = [
            { id: user.identityVerification?.documentPublicId, types: ['authenticated'] },
            { id: user.hostProfile?.governmentIdPublicId, types: ['authenticated', 'upload'] },
            { id: user.studentProfile?.studentIdPublicId, types: ['authenticated', 'upload'] },
        ].filter((d) => !!d.id);
        const student = await this.model('StudentProfile')?.findOne({ userId: user._id }).select('studentIdPublicId').lean().exec();
        if (student?.studentIdPublicId)
            documents.push({ id: student.studentIdPublicId, types: ['authenticated', 'upload'] });
        await this.closeAccount(user._id);
        await this.clearRelated(user._id, email);
        for (const d of documents) {
            for (const type of d.types) {
                await cloudinary_1.v2.uploader.destroy(d.id, { type, resource_type: 'image', invalidate: true }).catch(() => undefined);
            }
        }
        const photoId = cloudinaryId(profilePicture);
        if (photoId)
            await cloudinary_1.v2.uploader.destroy(photoId, { resource_type: 'image', invalidate: true }).catch(() => undefined);
        if (appleRefreshToken)
            await this.appleAuth.revoke(appleRefreshToken);
        if (email)
            void this.email.sendAccountDeletedEmail(email, name, appLanguage).catch(() => undefined);
        this.logger.log(`Account ${userId} deleted by its owner`);
        return { message: 'Account deleted' };
    }
    async closeAccount(id) {
        const unset = (keys) => Object.fromEntries(keys.map((k) => [k, 1]));
        await this.userModel.updateOne({ _id: id }, {
            $set: {
                name: exports.DELETED_NAME,
                phoneNumber: `temp_deleted_${id}`,
                role: user_schema_1.UserRole.REGISTERED_USER,
                isActive: false,
                deletedAt: new Date(),
                emailVerified: false,
                phoneVerified: false,
                sessions: [],
                pushTokens: [],
                favorites: [],
                preferences: {},
                searchHistory: [],
                recentlyViewed: [],
                tenants: [],
                paymentNumbers: [],
                blockedUsers: [],
                specialties: [],
                serviceAreas: [],
                profilePicture: null,
                hostProfile: null,
                studentProfile: null,
                agentPreferences: null,
                identityVerification: { status: 'unverified' },
                location: { type: 'Point', coordinates: [0, 0] },
                emailNotifications: false,
                smsNotifications: false,
                pushNotifications: false,
            },
            $unset: unset([
                'email', 'googleId', 'appleId', 'appleRefreshToken', 'password', 'twoFactorSecret',
                'phoneVerificationCode', 'phoneVerificationExpires', 'phoneVerificationSentAt',
                'emailVerificationToken', 'emailVerificationExpires', 'resetPasswordToken', 'resetPasswordExpires',
                'oauthCodeHash', 'oauthCodeChallenge', 'oauthCodeExpires', 'oauthCodeNewUser', 'oauthLinkHash', 'oauthLinkExpires',
                'licenseNumber', 'agency', 'bio', 'website', 'address', 'city', 'country', 'referredByAmbassador', 'referredAt',
            ]),
        });
    }
    async step(label, run) {
        try {
            await run();
        }
        catch (e) {
            this.logger.error(`Account deletion, ${label}: ${e?.message}`);
        }
    }
    async clearRelated(id, email) {
        const mine = [
            ['Notification', { userId: id }],
            ['Wishlist', { ownerId: id }],
            ['SavedSearch', { userId: id }],
            ['Comparison', { userId: id }],
            ['UserInteraction', { userId: id }],
            ['History', { userId: id }],
            ['LeadActivity', { userId: id }],
            ['Onboarding', { userId: id }],
            ['Lead', { ownerId: id }],
            ['SavedScholarship', { userId: id }],
            ['LanguageProfile', { userId: id }],
            ['LanguageMemory', { userId: id }],
            ['LanguageFollow', { $or: [{ userId: id }, { followId: id }] }],
            ['RoommateProfile', { userId: id }],
            ['RoommateMatch', { $or: [{ initiatorId: id }, { receiverId: id }] }],
            ['StudentProfile', { userId: id }],
            ['EssCart', { userId: id }],
            ['EssInterest', { userId: id }],
            ['HostMessageTemplate', { hostId: id }],
            ['PromoCode', { hostId: id }],
            ['HostPlanState', { userId: id }],
            ['CoHost', { $or: [{ userId: id }, { invitedBy: id }] }],
            ...(email ? [['Newsletter', { email }]] : []),
        ];
        for (const [name, filter] of mine) {
            await this.step(name, async () => this.model(name)?.deleteMany(filter).exec());
        }
        await this.step('chat_sessions', async () => this.connection.collection('chat_sessions').deleteMany({ userId: { $in: [id, String(id)] } }));
        const change = (name, filter, update, options = {}) => this.step(name, async () => this.model(name)?.updateMany(filter, update, options).exec());
        await change('Property', { ownerId: id }, { $set: { isActive: false }, $unset: { contactPhone: 1, contactEmail: 1 } });
        await change('Subscription', { userId: id, status: { $in: ['active', 'scheduled', 'pending'] } }, { $set: { status: 'cancelled', cancelledAt: new Date() } });
        await change('Wallet', { userId: id }, {
            $unset: { bankAccountName: 1, bankAccountNumber: 1, bankName: 1, bankCode: 1, mobileMoneyNumber: 1, mobileMoneyProvider: 1, withdrawalDetails: 1 },
            $set: { autoWithdrawal: false },
        });
        await change('Review', { userId: id }, { $set: { userName: exports.DELETED_NAME } });
        await change('CommunityPost', { authorId: id }, {
            $set: { 'authorSnapshot.name': exports.DELETED_NAME, 'authorSnapshot.initials': 'D', 'authorSnapshot.avatar': '', isActive: false },
        });
        await change('Inquiry', { userId: id }, { $unset: { contactEmail: 1, contactPhone: 1 } });
        await change('Appointment', { clientId: id, date: { $gt: new Date() }, status: { $in: ['scheduled', 'rescheduled'] } }, { $set: { status: 'cancelled', cancelledBy: 'client' } });
        await change('Appointment', { agentId: id, date: { $gt: new Date() }, status: { $in: ['scheduled', 'rescheduled'] } }, { $set: { status: 'cancelled', cancelledBy: 'agent' } });
        await change('Appointment', { clientId: id }, { $set: { clientName: exports.DELETED_NAME }, $unset: { clientEmail: 1, clientPhone: 1 } });
        await change('Feedback', { userId: id }, { $unset: { userId: 1 } });
        await change('EssOrder', { userId: id }, { $set: { recipient: { name: exports.DELETED_NAME, phone: '' }, 'delivery.address': '' }, $unset: { 'delivery.note': 1, 'delivery.district': 1 } });
        await change('EssShop', { ownerId: id }, { $set: { paused: true, status: 'suspended', statusReason: 'Owner deleted their account', phone: '', documents: [] }, $unset: { whatsapp: 1, payoutMethod: 1 } });
        await change('User', { 'hostProfile.coHostIds': id }, { $pull: { 'hostProfile.coHostIds': id } });
        await change('User', { blockedUsers: id }, { $pull: { blockedUsers: id } });
        await change('DigitalLease', { 'tenants.tenantUserId': id }, { $unset: { 'tenants.$[me].tenantEmail': 1, 'tenants.$[me].tenantPhone': 1 } }, { arrayFilters: [{ 'me.tenantUserId': id }] });
    }
};
exports.AccountDeletionService = AccountDeletionService;
exports.AccountDeletionService = AccountDeletionService = AccountDeletionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectConnection)()),
    __param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Connection !== "undefined" && mongoose_2.Connection) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, apple_auth_1.AppleAuth,
        email_service_1.EmailService])
], AccountDeletionService);
function cloudinaryId(url) {
    const m = /res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:.*\/)?v\d+\/(.+)\.[a-z0-9]+$/i.exec(String(url ?? ''));
    return m ? decodeURIComponent(m[1]) : null;
}
//# sourceMappingURL=account-deletion.service.js.map