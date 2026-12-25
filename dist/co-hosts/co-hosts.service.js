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
var CoHostsService_1;
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CoHostsService = exports.MAX_CO_HOSTS_PER_LISTING = void 0;
const common_1 = require("@nestjs/common");
const host_plans_service_1 = require("../host-plans/host-plans.service");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const co_host_schema_1 = require("./schemas/co-host.schema");
exports.MAX_CO_HOSTS_PER_LISTING = 5;
const INVITE_VALID_MS = 7 * 86_400_000;
const HOSTING_ROLES = [user_schema_1.UserRole.HOST, user_schema_1.UserRole.AGENT, user_schema_1.UserRole.LANDLORD];
const idOf = (user) => String(user._id ?? user.id);
const NOT_FOUND = 'We couldn’t find a host account with that email or phone number. They need to sign up as a host first.';
let CoHostsService = CoHostsService_1 = class CoHostsService {
    coHostModel;
    propertyModel;
    userModel;
    notifications;
    hostPlans;
    logger = new common_1.Logger(CoHostsService_1.name);
    constructor(coHostModel, propertyModel, userModel, notifications, hostPlans) {
        this.coHostModel = coHostModel;
        this.propertyModel = propertyModel;
        this.userModel = userModel;
        this.notifications = notifications;
        this.hostPlans = hostPlans;
    }
    async isActive(userId, propertyId) {
        if (!userId || !propertyId || !(0, mongoose_2.isValidObjectId)(String(userId)) || !(0, mongoose_2.isValidObjectId)(String(propertyId)))
            return false;
        return !!(await this.coHostModel.exists({
            userId: new mongoose_2.Types.ObjectId(String(userId)),
            propertyId: new mongoose_2.Types.ObjectId(String(propertyId)),
            status: co_host_schema_1.CoHostStatus.ACTIVE,
        }));
    }
    async propertyIdsFor(userId) {
        const rows = await this.coHostModel
            .find({ userId: new mongoose_2.Types.ObjectId(userId), status: co_host_schema_1.CoHostStatus.ACTIVE })
            .select('propertyId')
            .lean();
        return rows.map((row) => row.propertyId);
    }
    async notifyCoHosts(propertyId, params) {
        try {
            const rows = await this.coHostModel
                .find({ propertyId: new mongoose_2.Types.ObjectId(String(propertyId)), status: co_host_schema_1.CoHostStatus.ACTIVE })
                .select('userId')
                .lean();
            for (const row of rows) {
                await this.notifications.create({ type: notification_schema_1.NotificationType.SYSTEM, ...params, userId: String(row.userId) });
            }
        }
        catch (err) {
            this.logger.warn(`Notifying co-hosts of ${propertyId} failed: ${err?.message}`);
        }
    }
    async invite(owner, propertyId, contactRaw) {
        const property = await this.assertOwner(owner, propertyId);
        const contact = contactRaw.trim();
        const invitee = await this.findHostAccount(contact);
        if (!invitee)
            throw new common_1.NotFoundException(NOT_FOUND);
        const inviteeId = String(invitee._id);
        const ownerIds = [String(property.ownerId), String(property.agentId ?? '')];
        if (ownerIds.includes(inviteeId))
            throw new common_1.BadRequestException('This person already manages this listing');
        await this.hostPlans?.assertCanAddCoHost(String(property.ownerId));
        const count = await this.coHostModel.countDocuments({ propertyId: property._id, open: true });
        if (count >= exports.MAX_CO_HOSTS_PER_LISTING) {
            throw new common_1.BadRequestException(`A listing can have up to ${exports.MAX_CO_HOSTS_PER_LISTING} co-hosts`);
        }
        let invite;
        try {
            invite = await this.coHostModel.create({
                propertyId: property._id,
                invitedBy: new mongoose_2.Types.ObjectId(idOf(owner)),
                userId: invitee._id,
                contact,
            });
        }
        catch (err) {
            if (err?.code === 11000)
                throw new common_1.ConflictException('This person has already been invited to this listing');
            throw err;
        }
        await this.notify(inviteeId, {
            title: 'You’re invited to co-host',
            message: `You’ve been invited to help run ${property.title ?? 'a listing'}.`,
            fr: { title: 'Vous êtes invité à co-gérer une annonce', message: `Vous êtes invité à aider à gérer ${property.title ?? 'une annonce'}.` },
            link: '/host/co-hosts',
            metadata: { propertyId: String(property._id) },
        });
        return this.publicView(invite);
    }
    async forProperty(owner, propertyId) {
        const property = await this.assertOwner(owner, propertyId);
        const rows = await this.coHostModel
            .find({ propertyId: property._id, open: true })
            .populate('userId', 'name profilePicture')
            .sort({ createdAt: 1 })
            .lean();
        return rows.map((row) => ({
            _id: String(row._id),
            status: row.status,
            contact: row.contact,
            name: row.status === co_host_schema_1.CoHostStatus.ACTIVE ? row.userId?.name : undefined,
            profilePicture: row.status === co_host_schema_1.CoHostStatus.ACTIVE ? row.userId?.profilePicture : undefined,
        }));
    }
    async remove(user, id) {
        const row = await this.findRow(id);
        if (String(row.userId) !== idOf(user))
            await this.assertOwner(user, String(row.propertyId));
        const leaving = String(row.userId) === idOf(user);
        const removed = await this.coHostModel.findOneAndUpdate({ _id: id, open: true }, { $set: { status: co_host_schema_1.CoHostStatus.REMOVED, open: false, respondedAt: new Date() } });
        if (!removed)
            return;
        if (removed.status !== co_host_schema_1.CoHostStatus.ACTIVE)
            return;
        const property = await this.propertyModel.findById(row.propertyId).select('title').lean();
        const title = property?.title ?? 'a listing';
        await this.notify(leaving ? String(row.invitedBy) : String(row.userId), {
            title: leaving ? 'A co-host left' : 'You’re no longer a co-host',
            message: leaving ? `A co-host stopped helping with ${title}.` : `You no longer help run ${title}.`,
            fr: { title: leaving ? 'Un co-hôte est parti' : "Vous n'êtes plus co-hôte", message: leaving ? `Un co-hôte a cessé d'aider avec ${property?.title ?? 'une annonce'}.` : `Vous n'aidez plus à gérer ${property?.title ?? 'une annonce'}.` },
            link: '/host/co-hosts',
            metadata: { propertyId: String(row.propertyId) },
        });
    }
    async mine(user) {
        const rows = await this.coHostModel
            .find({ userId: new mongoose_2.Types.ObjectId(idOf(user)), status: { $in: [co_host_schema_1.CoHostStatus.PENDING, co_host_schema_1.CoHostStatus.ACTIVE] } })
            .populate('propertyId', 'title images type listingType city')
            .sort({ createdAt: -1 })
            .lean();
        return rows
            .filter((row) => row.propertyId)
            .filter((row) => row.status === co_host_schema_1.CoHostStatus.ACTIVE || !this.inviteExpired(row))
            .map((row) => ({ _id: String(row._id), status: row.status, property: row.propertyId }));
    }
    async respond(user, id, accept) {
        const row = await this.findRow(id);
        if (String(row.userId) !== idOf(user))
            throw new common_1.ForbiddenException('This invitation is not for you');
        if (accept && this.inviteExpired(row))
            throw new common_1.ConflictException('This invitation has expired. Ask for a new one.');
        const updated = await this.coHostModel.findOneAndUpdate({ _id: id, status: co_host_schema_1.CoHostStatus.PENDING }, {
            $set: accept
                ? { status: co_host_schema_1.CoHostStatus.ACTIVE, respondedAt: new Date() }
                : { status: co_host_schema_1.CoHostStatus.DECLINED, open: false, respondedAt: new Date() },
        });
        if (!updated)
            throw new common_1.ConflictException('This invitation has already been answered');
        const property = await this.propertyModel.findById(row.propertyId).select('title').lean();
        await this.notify(String(row.invitedBy), {
            title: accept ? 'Your co-host accepted' : 'Your co-host invitation was declined',
            message: `${accept ? 'They can now help run' : 'They won’t be helping with'} ${property?.title ?? 'your listing'}.`,
            fr: { title: accept ? 'Votre co-hôte a accepté' : 'Votre invitation de co-hôte a été refusée', message: `${accept ? 'Cette personne peut maintenant aider à gérer' : "Cette personne n'aidera pas avec"} ${property?.title ?? 'votre annonce'}.` },
            link: '/host/co-hosts',
            metadata: { propertyId: String(row.propertyId) },
        });
    }
    async assertOwner(user, propertyId) {
        if (!(0, mongoose_2.isValidObjectId)(propertyId))
            throw new common_1.NotFoundException('Listing not found');
        const property = await this.propertyModel.findById(propertyId).select('ownerId agentId title');
        if (!property)
            throw new common_1.NotFoundException('Listing not found');
        const uid = idOf(user);
        const isOwner = String(property.ownerId) === uid || String(property.agentId ?? '') === uid;
        if (!isOwner && user.role !== user_schema_1.UserRole.ADMIN)
            throw new common_1.ForbiddenException('Only the listing’s host can manage co-hosts');
        return property;
    }
    async findHostAccount(contact) {
        const query = contact.includes('@')
            ? { email: contact.toLowerCase() }
            : { phoneNumber: { $in: this.phoneForms(contact) } };
        return this.userModel.findOne({ ...query, role: { $in: HOSTING_ROLES }, isActive: { $ne: false } }).select('_id');
    }
    phoneForms(contact) {
        const digits = contact.replace(/\D/g, '');
        const local = digits.replace(/^237/, '');
        return [...new Set([contact, digits, local, `237${local}`, `+237${local}`])];
    }
    inviteExpired(row) {
        return row.status === co_host_schema_1.CoHostStatus.PENDING && new Date(row.createdAt).getTime() + INVITE_VALID_MS < Date.now();
    }
    publicView(row) {
        return { _id: String(row._id), status: row.status, contact: row.contact };
    }
    async findRow(id) {
        if (!(0, mongoose_2.isValidObjectId)(id))
            throw new common_1.NotFoundException('Invitation not found');
        const row = await this.coHostModel.findById(id);
        if (!row)
            throw new common_1.NotFoundException('Invitation not found');
        return row;
    }
    async notify(userId, params) {
        try {
            await this.notifications.create({ userId, type: notification_schema_1.NotificationType.SYSTEM, ...params });
        }
        catch (err) {
            this.logger.warn(`Notification to ${userId} failed: ${err?.message}`);
        }
    }
};
exports.CoHostsService = CoHostsService;
exports.CoHostsService = CoHostsService = CoHostsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(co_host_schema_1.CoHost.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(2, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(4, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, notifications_service_1.NotificationsService,
        host_plans_service_1.HostPlansService])
], CoHostsService);
//# sourceMappingURL=co-hosts.service.js.map