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
var ReportsService_1;
var _a, _b, _c, _d, _e;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const report_schema_1 = require("./schemas/report.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const conversation_schema_1 = require("../chat/schemas/conversation.schema");
const message_schema_1 = require("../chat/schemas/message.schema");
const send_warning_dto_1 = require("./dto/send-warning.dto");
const email_service_1 = require("../email/email.service");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const OPEN_STATUSES = ['pending', 'reviewed'];
const EVIDENCE = 15;
let ReportsService = ReportsService_1 = class ReportsService {
    reportModel;
    propertyModel;
    userModel;
    emailService;
    notificationsService;
    conversationModel;
    messageModel;
    logger = new common_1.Logger(ReportsService_1.name);
    constructor(reportModel, propertyModel, userModel, emailService, notificationsService, conversationModel, messageModel) {
        this.reportModel = reportModel;
        this.propertyModel = propertyModel;
        this.userModel = userModel;
        this.emailService = emailService;
        this.notificationsService = notificationsService;
        this.conversationModel = conversationModel;
        this.messageModel = messageModel;
    }
    async create(createReportDto, reporterId, propertyId) {
        if (!(0, mongoose_2.isValidObjectId)(propertyId))
            throw new common_1.NotFoundException('Listing not found');
        const property = await this.propertyModel.findById(propertyId).select('ownerId agentId title').lean();
        if (!property)
            throw new common_1.NotFoundException('Listing not found');
        if ([String(property.ownerId), String(property.agentId ?? '')].includes(String(reporterId))) {
            throw new common_1.BadRequestException('You can’t report your own listing');
        }
        const already = await this.reportModel.exists({ reporter: reporterId, property: propertyId, status: 'pending' });
        if (already)
            throw new common_1.ConflictException('You already reported this listing');
        const report = new this.reportModel({
            ...createReportDto,
            reporter: reporterId,
            property: propertyId,
        });
        const saved = await report.save();
        try {
            await this.notificationsService.notifyAdmins({
                title: 'Listing reported',
                message: `${property.title ?? 'A listing'} was reported: ${createReportDto.reason}.`,
                link: '/admin/reports',
                metadata: { propertyId: String(propertyId), reportId: String(saved._id) },
            });
        }
        catch (err) {
            this.logger.warn(`Report ${saved._id}: admins not notified: ${err?.message}`);
        }
        return saved;
    }
    async createForUser(dto, reporterId, userId) {
        if (!(0, mongoose_2.isValidObjectId)(userId))
            throw new common_1.NotFoundException('User not found');
        if (String(userId) === String(reporterId))
            throw new common_1.BadRequestException('You can’t report yourself');
        const person = await this.userModel.findById(userId).select('name').lean();
        if (!person)
            throw new common_1.NotFoundException('User not found');
        const already = await this.reportModel.exists({ reporter: reporterId, reportedUser: userId, status: 'pending' });
        if (already)
            throw new common_1.ConflictException('You already reported this person');
        const evidence = dto.conversationId ? await this.evidenceFrom(dto.conversationId, reporterId, userId, dto.messageId) : undefined;
        const saved = await new this.reportModel({
            reason: dto.reason,
            details: dto.details,
            reporter: reporterId,
            reportedUser: userId,
            ...(evidence ? { conversation: dto.conversationId, evidence } : {}),
        }).save();
        try {
            await this.notificationsService.notifyAdmins({
                title: 'Person reported',
                message: `${person.name ?? 'Someone'} was reported: ${dto.reason}.`,
                link: '/admin/reports',
                metadata: { reportId: String(saved._id) },
            });
        }
        catch (err) {
            this.logger.warn(`Report ${saved._id}: admins not notified: ${err?.message}`);
        }
        return { message: 'Report sent' };
    }
    async evidenceFrom(conversationId, reporterId, userId, messageId) {
        const oid = (v) => new mongoose_2.Types.ObjectId(v);
        const conversation = await this.conversationModel.exists({
            _id: conversationId,
            'participants.userId': { $all: [oid(reporterId), oid(userId)] },
        });
        if (!conversation)
            return undefined;
        const recent = await this.messageModel
            .find({ conversationId: oid(conversationId), isDeleted: { $ne: true } })
            .sort({ createdAt: -1 }).limit(EVIDENCE).lean().exec();
        if (messageId && !recent.some((m) => String(m._id) === messageId)) {
            const one = await this.messageModel.findOne({ _id: messageId, conversationId: oid(conversationId) }).lean().exec();
            if (one)
                recent.push(one);
        }
        return recent
            .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
            .map((m) => ({
            byReported: String(m.senderId) === String(userId),
            text: (m.content || m.attachments?.map((a) => a.url).join(' ') || `[${m.type}]`).slice(0, 1000),
            at: m.createdAt,
            ...(messageId && String(m._id) === messageId ? { reported: true } : {}),
        }));
    }
    async suspendUser(reportId, reason, admin) {
        if (!(0, mongoose_2.isValidObjectId)(reportId))
            throw new common_1.NotFoundException('Report not found');
        const report = await this.reportModel.findById(reportId).select('reportedUser').lean().exec();
        if (!report?.reportedUser)
            throw new common_1.NotFoundException('Report not found');
        const person = await this.userModel.findById(report.reportedUser).select('name role email').lean();
        if (!person)
            throw new common_1.BadRequestException('This account no longer exists.');
        if (person.role === 'admin')
            throw new common_1.BadRequestException('An admin account can’t be suspended from here.');
        await this.userModel.updateOne({ _id: person._id }, { $set: { isActive: false, sessions: [], pushTokens: [] } });
        await this.propertyModel.updateMany({ ownerId: person._id, isActive: true }, { $set: { isActive: false } });
        const filter = { reportedUser: person._id, status: { $in: OPEN_STATUSES } };
        const open = await this.reportModel.find(filter).select('reporter').lean().exec();
        await this.reportModel.updateMany(filter, { status: 'resolved', adminNotes: `Account suspended: ${reason}` });
        await this.notifyReporters(open.map((x) => x.reporter), person.name, 'removed', true);
        this.logger.log(`User ${person._id} suspended by admin ${admin._id} via report ${reportId}`);
        return { message: `${person.name ?? 'The account'} is suspended.` };
    }
    async warnUser(report, dto, admin) {
        const person = await this.userModel.findById(report.reportedUser).select('name isActive').lean();
        if (!person)
            throw new common_1.BadRequestException('This account no longer exists.');
        await this.notificationsService.create({
            userId: String(person._id),
            type: notification_schema_1.NotificationType.SYSTEM,
            title: 'A warning about your messages',
            message: dto.message,
            metadata: { reportId: String(report._id) },
        }, { title: 'Un avertissement sur vos messages', message: dto.message });
        if (report.status === 'pending') {
            await this.reportModel.findByIdAndUpdate(report._id, {
                status: 'reviewed',
                adminNotes: `Warning sent on ${new Date().toLocaleDateString()}`,
            });
        }
        this.logger.log(`User ${person._id} warned by admin ${admin._id} via report ${report._id}`);
        return { message: `Warning sent to ${person.name ?? 'this person'}.` };
    }
    async findAll(query) {
        const { status, propertyId, state } = query;
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
        const skip = (page - 1) * limit;
        const filter = {};
        if (state === 'open')
            filter.status = { $in: OPEN_STATUSES };
        else if (state === 'closed')
            filter.status = { $in: ['resolved', 'dismissed'] };
        else if (status)
            filter.status = status;
        if (propertyId)
            filter.property = propertyId;
        const [reports, total, openCount] = await Promise.all([
            this.reportModel
                .find(filter)
                .populate('reporter', 'name email phoneNumber profilePicture')
                .populate({
                path: 'property',
                select: 'title city address images approvalStatus isActive ownerId',
                populate: { path: 'ownerId', select: 'name email phoneNumber' },
            })
                .populate('reportedUser', 'name email phoneNumber profilePicture role isActive')
                .sort({ createdAt: state === 'open' ? 1 : -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.reportModel.countDocuments(filter).exec(),
            this.reportModel.countDocuments({ status: { $in: OPEN_STATUSES } }).exec(),
        ]);
        const propertyIds = reports.map((r) => r.property?._id).filter(Boolean);
        const counts = propertyIds.length
            ? await this.reportModel.aggregate([
                { $match: { property: { $in: propertyIds }, status: { $in: OPEN_STATUSES } } },
                { $group: { _id: '$property', count: { $sum: 1 } } },
            ])
            : [];
        const countById = new Map(counts.map((c) => [String(c._id), c.count]));
        const data = reports.map((r) => ({
            ...r,
            openOnListing: r.property?._id ? countById.get(String(r.property._id)) ?? 0 : 0,
        }));
        return { data, total, openCount, page, limit };
    }
    async findOne(id) {
        const report = await this.reportModel
            .findById(id)
            .populate('reporter', 'name email profilePicture phoneNumber')
            .populate({
            path: 'property',
            select: 'title description address city price images approvalStatus isActive ownerId',
            populate: { path: 'ownerId', select: 'name email phoneNumber' },
        })
            .exec();
        if (!report) {
            throw new common_1.NotFoundException(`Report with ID ${id} not found`);
        }
        return report;
    }
    async updateStatus(id, updateDto) {
        const before = (0, mongoose_2.isValidObjectId)(id)
            ? await this.reportModel.findById(id).select('status').lean().exec()
            : null;
        const report = await this.reportModel
            .findByIdAndUpdate(id, updateDto, { new: true })
            .populate('reporter', 'name email profilePicture')
            .populate('property', 'title city')
            .populate('reportedUser', 'name')
            .exec();
        if (!report) {
            throw new common_1.NotFoundException(`Report with ID ${id} not found`);
        }
        const closedNow = OPEN_STATUSES.includes(String(before?.status)) && ['resolved', 'dismissed'].includes(report.status);
        if (closedNow) {
            const reporterId = report.reporter?._id ?? report.reporter;
            await this.notifyReporters([reporterId], report.reportedUser ? report.reportedUser?.name : report.property?.title, report.status === 'dismissed' ? 'dismissed' : 'resolved', !!report.reportedUser);
        }
        return report;
    }
    async notifyReporters(reporterIds, propertyTitle, outcome, aboutPerson = false) {
        const ids = [...new Set(reporterIds.filter(Boolean).map(String))];
        const listing = propertyTitle ? `"${propertyTitle}"` : 'the listing';
        const annonce = propertyTitle ? `« ${propertyTitle} »` : "l'annonce";
        const who = propertyTitle || 'this person';
        const qui = propertyTitle || 'cette personne';
        const person = {
            removed: {
                en: { title: 'Thanks for your report', message: `We reviewed your report about ${who} and closed their account.` },
                fr: { title: 'Merci pour votre signalement', message: `Nous avons examiné votre signalement concernant ${qui} et fermé son compte.` },
            },
            resolved: {
                en: { title: 'Thanks for your report', message: `We reviewed your report about ${who} and dealt with it.` },
                fr: { title: 'Merci pour votre signalement', message: `Nous avons examiné votre signalement concernant ${qui} et l'avons traité.` },
            },
            dismissed: {
                en: { title: 'We reviewed your report', message: `We looked into your report about ${who} and found nothing against our rules. You can still block them.` },
                fr: { title: 'Nous avons examiné votre signalement', message: `Nous avons vérifié votre signalement concernant ${qui} et n'avons rien trouvé de contraire à nos règles. Vous pouvez toujours bloquer cette personne.` },
            },
        };
        const text = aboutPerson ? person[outcome] : {
            removed: {
                en: { title: 'Thanks for your report', message: `We reviewed your report about ${listing} and took it off HoroHouse.` },
                fr: { title: 'Merci pour votre signalement', message: `Nous avons examiné votre signalement concernant ${annonce} et l'avons retirée de HoroHouse.` },
            },
            resolved: {
                en: { title: 'Thanks for your report', message: `We reviewed your report about ${listing} and dealt with it.` },
                fr: { title: 'Merci pour votre signalement', message: `Nous avons examiné votre signalement concernant ${annonce} et l'avons traité.` },
            },
            dismissed: {
                en: { title: 'We reviewed your report', message: `We looked into your report about ${listing} and found it follows our rules, so it stays up. Thanks for helping keep HoroHouse safe.` },
                fr: { title: 'Nous avons examiné votre signalement', message: `Nous avons vérifié votre signalement concernant ${annonce} : elle respecte nos règles et reste en ligne. Merci de nous aider à garder HoroHouse sûr.` },
            },
        }[outcome];
        for (const userId of ids) {
            try {
                await this.notificationsService.create({ userId, type: notification_schema_1.NotificationType.SYSTEM, title: text.en.title, message: text.en.message, metadata: { outcome } }, text.fr);
            }
            catch (err) {
                this.logger.warn(`Reporter ${userId} wasn't told the outcome: ${err?.message}`);
            }
        }
    }
    async remove(id) {
        const result = await this.reportModel.findByIdAndDelete(id).exec();
        if (!result) {
            throw new common_1.NotFoundException(`Report with ID ${id} not found`);
        }
    }
    async getStats() {
        const [total, pending, resolved, dismissed] = await Promise.all([
            this.reportModel.countDocuments(),
            this.reportModel.countDocuments({ status: 'pending' }),
            this.reportModel.countDocuments({ status: 'resolved' }),
            this.reportModel.countDocuments({ status: 'dismissed' }),
        ]);
        return { total, pending, resolved, dismissed };
    }
    async deleteReportedProperty(reportId, admin) {
        const report = await this.reportModel
            .findById(reportId)
            .populate({
            path: 'property',
            populate: { path: 'ownerId', select: 'name firstName lastName email' },
        })
            .exec();
        if (!report) {
            throw new common_1.NotFoundException(`Report with ID ${reportId} not found`);
        }
        const property = report.property;
        if (!property || !property._id) {
            throw new common_1.BadRequestException('The property associated with this report has already been deleted.');
        }
        const propertyId = property._id.toString();
        const propertyTitle = property.title ?? 'Untitled Property';
        const owner = property.ownerId;
        await this.propertyModel.findByIdAndDelete(propertyId).exec();
        this.logger.log(`Property ${propertyId} ("${propertyTitle}") deleted by admin ${admin._id} via report ${reportId}`);
        const openReports = await this.reportModel
            .find({ property: propertyId, status: { $in: ['pending', 'reviewed'] } })
            .select('reporter')
            .lean()
            .exec();
        await this.reportModel.updateMany({ property: propertyId, status: { $in: ['pending', 'reviewed'] } }, { status: 'resolved', adminNotes: `Property deleted by admin on ${new Date().toLocaleDateString()}` });
        await this.notifyReporters(openReports.map((x) => x.reporter), propertyTitle, 'removed');
        if (owner?._id) {
            const ownerId = owner._id.toString();
            this.notificationsService
                .create({
                userId: ownerId,
                type: notification_schema_1.NotificationType.SYSTEM,
                title: 'Your property has been removed',
                message: `Your listing "${propertyTitle}" has been removed from the platform following a report review by our admin team. If you believe this is a mistake, please contact support.`,
                fr: { title: 'Votre logement a été retiré', message: `Votre annonce « ${propertyTitle} » a été retirée de la plateforme après examen d'un signalement par notre équipe. Si vous pensez qu'il s'agit d'une erreur, contactez le support.` },
                link: '/dashboard',
                metadata: { propertyTitle },
            })
                .catch((err) => this.logger.error('Failed to send deletion notification to owner', err));
            if (owner.email) {
                const ownerName = owner.firstName ?? owner.name ?? 'Property Owner';
                this.emailService
                    .sendPropertyRemovedEmail(owner.email, ownerName, propertyTitle)
                    .catch((err) => this.logger.error('Failed to send property removal email', err));
            }
        }
        return { message: `Property "${propertyTitle}" has been permanently deleted.` };
    }
    async hideListing(reportId, reason, admin) {
        if (!(0, mongoose_2.isValidObjectId)(reportId))
            throw new common_1.NotFoundException('Report not found');
        const report = await this.reportModel.findById(reportId).select('property').lean().exec();
        if (!report)
            throw new common_1.NotFoundException('Report not found');
        if (!report.property)
            throw new common_1.BadRequestException('This report is not about a listing.');
        const property = await this.propertyModel
            .findByIdAndUpdate(report.property, { approvalStatus: property_schema_1.ApprovalStatus.REJECTED, isActive: false, rejectionReason: reason })
            .select('title ownerId')
            .lean()
            .exec();
        if (!property)
            throw new common_1.BadRequestException('This listing no longer exists.');
        const openReports = await this.reportModel
            .find({ property: property._id, status: { $in: OPEN_STATUSES } })
            .select('reporter')
            .lean()
            .exec();
        await this.reportModel.updateMany({ property: property._id, status: { $in: OPEN_STATUSES } }, { status: 'resolved', adminNotes: `Listing hidden: ${reason}` });
        await this.notifyReporters(openReports.map((x) => x.reporter), property.title, 'removed');
        this.logger.log(`Listing ${property._id} hidden by admin ${admin._id} via report ${reportId}`);
        if (property.ownerId) {
            try {
                await this.notificationsService.create({
                    userId: String(property.ownerId),
                    type: notification_schema_1.NotificationType.SYSTEM,
                    title: 'Your listing has been hidden',
                    message: `"${property.title ?? 'Your listing'}" was hidden after a report: ${reason}`,
                    metadata: { propertyId: String(property._id), reportId },
                }, {
                    title: 'Votre annonce a été masquée',
                    message: `« ${property.title ?? 'Votre annonce'} » a été masquée suite à un signalement : ${reason}`,
                });
            }
            catch (err) {
                this.logger.warn(`Listing ${property._id} hidden, but the owner wasn't notified: ${err?.message}`);
            }
        }
        return { message: `"${property.title ?? 'The listing'}" is hidden.` };
    }
    async warnOwner(reportId, dto, admin) {
        const report = await this.reportModel
            .findById(reportId)
            .populate({
            path: 'property',
            select: 'title ownerId address city',
            populate: { path: 'ownerId', select: 'name firstName lastName email' },
        })
            .exec();
        if (!report) {
            throw new common_1.NotFoundException(`Report with ID ${reportId} not found`);
        }
        if (report.reportedUser)
            return this.warnUser(report, dto, admin);
        const property = report.property;
        if (!property || !property._id) {
            throw new common_1.BadRequestException('Cannot send a warning — the reported property no longer exists.');
        }
        const owner = property.ownerId;
        if (!owner?._id) {
            throw new common_1.BadRequestException('Cannot send a warning — property owner information is unavailable.');
        }
        const ownerId = owner._id.toString();
        const ownerName = owner.firstName ?? owner.name ?? 'Property Owner';
        const propertyTitle = property.title ?? 'Untitled Property';
        const severity = dto.severity ?? send_warning_dto_1.WarningSeverity.WARNING;
        const isFinal = severity === send_warning_dto_1.WarningSeverity.FINAL_WARNING;
        const notifTitle = isFinal
            ? `⚠️ Final Warning: Action required on your listing`
            : `⚠️ Warning regarding your listing`;
        await this.notificationsService.create({
            userId: ownerId,
            type: notification_schema_1.NotificationType.SYSTEM,
            title: notifTitle,
            message: `Regarding your property "${propertyTitle}": ${dto.message}`,
            fr: { title: isFinal ? '⚠️ Dernier avertissement : action requise sur votre annonce' : '⚠️ Avertissement concernant votre annonce', message: `Concernant votre logement « ${propertyTitle} » : ${dto.message}` },
            link: `/dashboard/properties`,
            metadata: {
                propertyTitle,
                propertyId: property._id.toString(),
                reportId,
                severity,
            },
        });
        if (owner.email) {
            this.emailService
                .sendPropertyWarningEmail(owner.email, ownerName, propertyTitle, dto.message, severity)
                .catch((err) => this.logger.error('Failed to send warning email to owner', err));
        }
        if (report.status === 'pending') {
            await this.reportModel.findByIdAndUpdate(reportId, {
                status: 'reviewed',
                adminNotes: `Warning sent to owner on ${new Date().toLocaleDateString()}. ${report.adminNotes ?? ''}`.trim(),
            });
        }
        this.logger.log(`Warning (severity: ${severity}) sent to owner ${ownerId} for property "${propertyTitle}" by admin ${admin._id}`);
        return {
            message: `Warning successfully sent to ${ownerName} (${owner.email ?? 'no email on file'}).`,
        };
    }
};
exports.ReportsService = ReportsService;
exports.ReportsService = ReportsService = ReportsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(report_schema_1.Report.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(2, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(5, (0, mongoose_1.InjectModel)(conversation_schema_1.Conversation.name)),
    __param(6, (0, mongoose_1.InjectModel)(message_schema_1.Message.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, email_service_1.EmailService,
        notifications_service_1.NotificationsService, typeof (_d = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _d : Object, typeof (_e = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _e : Object])
], ReportsService);
//# sourceMappingURL=reports.service.js.map