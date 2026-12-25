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
var HostOnboardingService_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HostOnboardingService = void 0;
exports.normalizeCameroonPhone = normalizeCameroonPhone;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const crypto = require("crypto");
const user_schema_1 = require("../users/schemas/user.schema");
const property_schema_1 = require("./schemas/property.schema");
const users_service_1 = require("../users/users.service");
const email_service_1 = require("../email/email.service");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const OWNER_ROLES = [user_schema_1.UserRole.HOST, user_schema_1.UserRole.AGENT, user_schema_1.UserRole.LANDLORD];
const UPGRADABLE_ROLES = [user_schema_1.UserRole.REGISTERED_USER, user_schema_1.UserRole.GUEST];
const INVITE_VALID_MS = 7 * 86_400_000;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function normalizeCameroonPhone(raw) {
    let p = String(raw ?? '').replace(/[^\d+]/g, '');
    if (p.startsWith('00'))
        p = `+${p.slice(2)}`;
    if (/^\d{9}$/.test(p))
        p = `+237${p}`;
    else if (/^237\d{9}$/.test(p))
        p = `+${p}`;
    if (!/^\+\d{8,15}$/.test(p))
        throw new common_1.BadRequestException('Enter a valid phone number, e.g. 6 99 00 00 00');
    return p;
}
let HostOnboardingService = HostOnboardingService_1 = class HostOnboardingService {
    userModel;
    propertyModel;
    usersService;
    emailService;
    notifications;
    logger = new common_1.Logger(HostOnboardingService_1.name);
    constructor(userModel, propertyModel, usersService, emailService, notifications) {
        this.userModel = userModel;
        this.propertyModel = propertyModel;
        this.usersService = usersService;
        this.emailService = emailService;
        this.notifications = notifications;
    }
    async findOrCreateHost(input) {
        const targetRole = input.role === 'landlord' ? user_schema_1.UserRole.LANDLORD : user_schema_1.UserRole.HOST;
        const phoneNumber = normalizeCameroonPhone(input.phoneNumber);
        const email = input.email?.trim().toLowerCase() || undefined;
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            throw new common_1.BadRequestException('Enter a valid email address');
        const byPhone = await this.userModel.findOne({ phoneNumber }).exec();
        const byEmail = email
            ? await this.userModel.findOne({ email: { $regex: `^${escapeRegex(email)}$`, $options: 'i' } }).exec()
            : null;
        if (byPhone && byEmail && String(byPhone._id) !== String(byEmail._id)) {
            throw new common_1.ConflictException('This phone number and this email belong to two different accounts');
        }
        let user = byPhone ?? byEmail;
        let created = false;
        let upgraded = false;
        if (!user) {
            const name = input.name?.trim();
            if (!name)
                throw new common_1.BadRequestException('Enter the host’s name');
            if (!email)
                throw new common_1.BadRequestException('Enter the host’s email: it’s how they sign in to their new account');
            user = await new this.userModel({
                name,
                email,
                phoneNumber,
                role: user_schema_1.UserRole.REGISTERED_USER,
                isActive: true,
                onboardingStatus: user_schema_1.OnboardingStatus.COMPLETED,
            }).save();
            created = true;
        }
        if (user.isActive === false)
            throw new common_1.ForbiddenException('This account is deactivated');
        if (user.role === user_schema_1.UserRole.ADMIN)
            throw new common_1.BadRequestException('This is an admin account');
        if (!OWNER_ROLES.includes(user.role)) {
            if (!UPGRADABLE_ROLES.includes(user.role)) {
                throw new common_1.BadRequestException(`This is a ${user.role} account: it can’t own a listing`);
            }
            await this.usersService.setRole(String(user._id), targetRole);
            upgraded = !created;
            user.role = targetRole;
        }
        if (created)
            this.logger.log(`${targetRole} account created by an admin for listing set-up: ${user._id}`);
        return {
            id: String(user._id),
            name: user.name,
            email: user.email,
            phoneNumber: user.phoneNumber,
            role: user.role,
            created,
            upgraded,
        };
    }
    async sendToHost(propertyId, admin) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid listing ID');
        const property = await this.propertyModel.findById(propertyId).select('title ownerId awaitingHostConfirmation publishedBy').lean().exec();
        if (!property)
            throw new common_1.NotFoundException('Listing not found');
        if (!property.awaitingHostConfirmation)
            throw new common_1.BadRequestException('This listing isn’t waiting for its host');
        const host = await this.userModel.findById(property.ownerId).select('+password name email').exec();
        if (!host)
            throw new common_1.NotFoundException('Host not found');
        const title = String(property.title ?? '');
        let notified = false;
        try {
            await this.notifications.create({
                userId: String(host._id),
                type: notification_schema_1.NotificationType.PROPERTY_UPDATE,
                title: 'Your home is ready to publish',
                message: `The HoroHouse team set up "${title}" for you. Check it and tap Publish to open it to guests.`,
                link: '/(tabs)/properties',
            }, {
                title: 'Votre logement est prêt à être publié',
                message: `L’équipe HoroHouse a préparé « ${title} » pour vous. Vérifiez-le et touchez Publier pour l’ouvrir aux voyageurs.`,
            });
            notified = true;
        }
        catch (e) {
            this.logger.warn(`Listing-ready notification failed for ${host._id}: ${e?.message}`);
        }
        let emailed = false;
        if (host.email) {
            let token = null;
            if (!host.password) {
                token = crypto.randomBytes(32).toString('hex');
                host.resetPasswordToken = crypto.createHash('sha256').update(token).digest('hex');
                host.resetPasswordExpires = new Date(Date.now() + INVITE_VALID_MS);
                await host.save();
            }
            try {
                await this.emailService.sendHostListingInviteEmail(host.email, host.name, title, token);
                emailed = true;
            }
            catch (e) {
                this.logger.warn(`Listing-ready email failed for ${host._id}: ${e?.message}`);
            }
        }
        this.logger.log(`Listing ${propertyId} sent to host ${host._id} by admin ${String(admin?._id ?? admin?.id)}`);
        return { notified, emailed };
    }
    async awaitingConfirmation() {
        return this.propertyModel
            .find({ awaitingHostConfirmation: true })
            .select('title city images createdAt ownerId publishedBy')
            .populate('ownerId', 'name phoneNumber email')
            .sort({ createdAt: -1 })
            .limit(100)
            .lean()
            .exec();
    }
};
exports.HostOnboardingService = HostOnboardingService;
exports.HostOnboardingService = HostOnboardingService = HostOnboardingService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(2, (0, common_1.Inject)((0, common_1.forwardRef)(() => users_service_1.UsersService))),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, users_service_1.UsersService,
        email_service_1.EmailService,
        notifications_service_1.NotificationsService])
], HostOnboardingService);
//# sourceMappingURL=host-onboarding.service.js.map