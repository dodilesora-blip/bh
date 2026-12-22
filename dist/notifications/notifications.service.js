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
var NotificationsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const notification_schema_1 = require("./schemas/notification.schema");
const admin_send_notification_dto_1 = require("./dto/admin-send-notification.dto");
const notifications_gateway_1 = require("./notifications.gateway");
const push_copy_1 = require("./push-copy");
const push_notifications_service_1 = require("./push-notifications.service");
const email_service_1 = require("../email/email.service");
const user_schema_1 = require("../users/schemas/user.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const push_image_1 = require("./push-image");
let NotificationsService = class NotificationsService {
    static { NotificationsService_1 = this; }
    notificationModel;
    userModel;
    propertyModel;
    notificationsGateway;
    pushNotificationsService;
    emailService;
    logger = new common_1.Logger(NotificationsService_1.name);
    constructor(notificationModel, userModel, propertyModel, notificationsGateway, pushNotificationsService, emailService) {
        this.notificationModel = notificationModel;
        this.userModel = userModel;
        this.propertyModel = propertyModel;
        this.notificationsGateway = notificationsGateway;
        this.pushNotificationsService = pushNotificationsService;
        this.emailService = emailService;
    }
    async emailHost(kind, bookingId, extra = {}) {
        try {
            if (!mongoose_2.Types.ObjectId.isValid(bookingId))
                return;
            const Booking = this.userModel.db.model('Booking');
            const b = await Booking.findById(bookingId).lean().exec();
            if (!b)
                return;
            const [host, guest, property] = await Promise.all([
                this.userModel.findById(b.hostId).select('email name').lean().exec(),
                this.userModel.findById(b.guestId).select('name phoneNumber').lean().exec(),
                this.propertyModel.findById(b.propertyId).select('title city images shortTermAmenities').lean().exec(),
            ]);
            if (!host?.email)
                return;
            const confirmed = ['confirmed', 'completed'].includes(String(b.status));
            await this.emailService.sendHostEmail(host.email, host.name, kind, {
                bookingId: String(b._id),
                propertyTitle: property?.title,
                propertyCity: property?.city,
                propertyImage: (0, push_image_1.pushImageUrl)((0, push_image_1.listingCoverUrl)(property?.images)),
                guestName: guest?.name,
                guestPhone: confirmed && /^\+?\d{8,15}$/.test(guest?.phoneNumber ?? '') ? guest.phoneNumber : undefined,
                checkIn: b.checkIn,
                checkOut: b.checkOut,
                nights: b.nights,
                adults: b.guests?.adults ?? 1,
                children: b.guests?.children ?? 0,
                guestNote: b.guestNote,
                currency: b.currency ?? 'XAF',
                total: b.priceBreakdown?.totalAmount,
                earnings: b.payout?.amount,
                checkInTime: property?.shortTermAmenities?.checkInTime,
                respondBy: b.expiresAt,
                instant: !!b.isInstantBook,
                ...extra,
            });
        }
        catch (err) {
            this.logger.warn(`Host email (${kind}) for booking ${bookingId} failed: ${err?.message}`);
        }
    }
    async create(createNotificationDto, fr) {
        const rawUserId = createNotificationDto.userId;
        if (!rawUserId || rawUserId === 'undefined' || rawUserId === 'null') {
            this.logger.warn(`Skipping notification creation: invalid or missing userId '${rawUserId}'`);
            throw new common_1.BadRequestException(`Invalid or missing userId '${rawUserId}'`);
        }
        const { fr: inlineFr, ...dtoWithoutFr } = createNotificationDto;
        createNotificationDto = dtoWithoutFr;
        fr = fr ?? inlineFr;
        if (fr && (await this.languageOf(String(rawUserId))) === 'fr') {
            createNotificationDto = { ...createNotificationDto, title: fr.title, message: fr.message };
        }
        const userIdObj = mongoose_2.Types.ObjectId.isValid(rawUserId)
            ? new mongoose_2.Types.ObjectId(rawUserId)
            : rawUserId;
        const [photo] = await this.photosFor([createNotificationDto.metadata]);
        if (photo)
            createNotificationDto = { ...createNotificationDto, metadata: { ...(createNotificationDto.metadata ?? {}), image: photo } };
        const notification = new this.notificationModel({
            ...createNotificationDto,
            userId: userIdObj,
        });
        const saved = await notification.save();
        try {
            this.notificationsGateway.sendNotificationToUser(String(createNotificationDto.userId), saved.toObject());
        }
        catch (wsErr) {
            this.logger.warn(`WebSocket notification emission failed: ${wsErr?.message}`);
        }
        if (!(await this.wantsPush(String(createNotificationDto.userId), createNotificationDto.type))) {
            this.logger.log(`Push skipped (user preference): ${saved._id}`);
            return saved;
        }
        try {
            const image = photo ?? (await this.pushImageFor(createNotificationDto.metadata));
            await this.pushNotificationsService.sendToUser(String(createNotificationDto.userId), {
                title: createNotificationDto.title,
                body: createNotificationDto.message,
                image,
                data: {
                    route: createNotificationDto.link,
                    notificationId: saved._id.toString(),
                    type: createNotificationDto.type,
                    metadata: createNotificationDto.metadata,
                },
            });
        }
        catch (pushErr) {
            this.logger.error(`Push notification delivery failed: ${pushErr?.message}`);
        }
        this.logger.log(`Notification created and sent: ${saved._id} for user ${createNotificationDto.userId}`);
        return saved;
    }
    async languageOf(userId) {
        if (!mongoose_2.Types.ObjectId.isValid(userId))
            return undefined;
        try {
            const u = await this.userModel.findById(userId).select('appLanguage').lean().exec();
            return u?.appLanguage === 'fr' ? 'fr' : u?.appLanguage === 'en' ? 'en' : undefined;
        }
        catch {
            return undefined;
        }
    }
    async pushImageFor(metadata) {
        try {
            const explicit = (0, push_image_1.pushImageUrl)(metadata?.image);
            if (explicit)
                return explicit;
            const propertyId = metadata?.propertyId ? String(metadata.propertyId) : '';
            if (!mongoose_2.Types.ObjectId.isValid(propertyId))
                return undefined;
            const p = await this.propertyModel.findById(propertyId).select('images').lean().exec();
            return (0, push_image_1.listingCoverUrl)(p?.images);
        }
        catch {
            return undefined;
        }
    }
    async photosFor(metas) {
        const out = metas.map((m) => (0, push_image_1.pushImageUrl)(m?.image));
        try {
            const idOf = (v) => (v && mongoose_2.Types.ObjectId.isValid(String(v)) ? String(v) : '');
            const bookingIds = [...new Set(metas.map((m, i) => (out[i] || idOf(m?.propertyId) ? '' : idOf(m?.bookingId))).filter(Boolean))];
            const bookingProp = new Map();
            if (bookingIds.length) {
                const Booking = this.userModel.db.model('Booking');
                const rows = await Booking.find({ _id: { $in: bookingIds } }).select('propertyId').lean().exec();
                rows.forEach((b) => b?.propertyId && bookingProp.set(String(b._id), String(b.propertyId)));
            }
            const propOf = (m) => idOf(m?.propertyId) || bookingProp.get(idOf(m?.bookingId)) || '';
            const propIds = [...new Set(metas.map((m, i) => (out[i] ? '' : propOf(m))).filter(Boolean))];
            const covers = new Map();
            if (propIds.length) {
                const rows = await this.propertyModel.find({ _id: { $in: propIds } }).select('images').lean().exec();
                rows.forEach((p) => covers.set(String(p._id), (0, push_image_1.listingCoverUrl)(p?.images)));
            }
            metas.forEach((m, i) => { if (!out[i])
                out[i] = covers.get(propOf(m)); });
            const personOf = (m) => idOf(m?.senderId) || idOf(m?.fromUserId) || idOf(m?.actorId);
            const people = [...new Set(metas.map((m, i) => (out[i] ? '' : personOf(m))).filter(Boolean))];
            if (people.length) {
                const rows = await this.userModel.find({ _id: { $in: people } }).select('profilePicture').lean().exec();
                const pics = new Map(rows.map((u) => [String(u._id), (0, push_image_1.pushImageUrl)(u?.profilePicture)]));
                metas.forEach((m, i) => { if (!out[i])
                    out[i] = pics.get(personOf(m)); });
            }
        }
        catch (e) {
            this.logger.warn(`Notification photos skipped: ${e?.message}`);
        }
        return out;
    }
    static PUSH_GROUPS = {
        [notification_schema_1.NotificationType.MESSAGE]: 'messages',
        [notification_schema_1.NotificationType.BOOKING_REQUEST]: 'bookings',
        [notification_schema_1.NotificationType.BOOKING_CONFIRMED]: 'bookings',
        [notification_schema_1.NotificationType.BOOKING_CANCELLED]: 'bookings',
        [notification_schema_1.NotificationType.BOOKING_REJECTED]: 'bookings',
        [notification_schema_1.NotificationType.BOOKING_COMPLETED]: 'bookings',
        [notification_schema_1.NotificationType.VIEWING]: 'bookings',
        [notification_schema_1.NotificationType.BOOKING_REMINDER]: 'reminders',
        [notification_schema_1.NotificationType.REVIEW_REQUEST]: 'reminders',
        [notification_schema_1.NotificationType.REVIEW_RECEIVED]: 'reviews',
        [notification_schema_1.NotificationType.REVIEW_PUBLISHED]: 'reviews',
        [notification_schema_1.NotificationType.REVIEW_RESPONSE]: 'reviews',
    };
    async wantsPush(userId, type) {
        const group = type ? NotificationsService_1.PUSH_GROUPS[type] : undefined;
        if (!group)
            return true;
        try {
            if (!mongoose_2.Types.ObjectId.isValid(userId))
                return true;
            const u = await this.userModel.findById(userId).select('pushNotifications notificationPrefs').lean().exec();
            if (!u)
                return true;
            if (u.pushNotifications === false)
                return false;
            return u.notificationPrefs?.[group] !== false;
        }
        catch {
            return true;
        }
    }
    async createBulk(userIds, notificationData) {
        const notifications = userIds.map((userId) => ({
            userId: mongoose_2.Types.ObjectId.isValid(userId) ? new mongoose_2.Types.ObjectId(userId) : userId,
            ...notificationData,
        }));
        const saved = await this.notificationModel.insertMany(notifications);
        saved.forEach((notification) => {
            this.notificationsGateway.sendNotificationToUser(notification.userId.toString(), notification.toObject());
        });
        this.logger.log(`Bulk notifications created and sent: ${saved.length} notifications`);
        return saved;
    }
    async findByUser(userId, query) {
        const { limit = 20, skip = 0, unreadOnly } = query;
        this.logger.log(`[findByUser] Called with userId: ${userId}, query: ${JSON.stringify(query)}`);
        const userStr = userId.toString();
        const userObj = mongoose_2.Types.ObjectId.isValid(userStr) ? new mongoose_2.Types.ObjectId(userStr) : userStr;
        const userFilter = { $in: [userObj, userStr] };
        const filter = { userId: userFilter };
        if (unreadOnly) {
            filter.read = false;
        }
        this.logger.log(`[findByUser] Query filter: ${JSON.stringify(filter)}`);
        try {
            const [notifications, total, unreadCount] = await Promise.all([
                this.notificationModel
                    .find(filter)
                    .sort({ createdAt: -1 })
                    .skip(skip)
                    .limit(limit)
                    .lean()
                    .exec(),
                this.notificationModel.countDocuments(filter),
                this.notificationModel.countDocuments({
                    userId: userFilter,
                    read: false,
                }),
            ]);
            this.logger.log(`[findByUser] Query results: ${notifications.length} notifications, ${total} total, ${unreadCount} unread`);
            const missing = notifications.filter((n) => !n?.metadata?.image);
            if (missing.length) {
                const photos = await this.photosFor(missing.map((n) => n.metadata));
                missing.forEach((n, i) => { if (photos[i])
                    n.metadata = { ...(n.metadata ?? {}), image: photos[i] }; });
            }
            return {
                notifications: notifications,
                unreadCount,
                total,
            };
        }
        catch (error) {
            this.logger.error(`[findByUser] Database query error: ${error.message}`);
            throw error;
        }
    }
    async getUnreadCount(userId) {
        try {
            const userStr = userId.toString();
            const userObj = mongoose_2.Types.ObjectId.isValid(userStr) ? new mongoose_2.Types.ObjectId(userStr) : userStr;
            const count = await this.notificationModel.countDocuments({
                userId: { $in: [userObj, userStr] },
                read: false,
            });
            this.logger.log(`[getUnreadCount] User ${userId} has ${count} unread notifications`);
            return count;
        }
        catch (error) {
            this.logger.error(`[getUnreadCount] Error: ${error.message}`);
            throw error;
        }
    }
    async markAsRead(notificationId, userId) {
        try {
            const notification = await this.notificationModel.findOneAndUpdate({
                _id: new mongoose_2.Types.ObjectId(notificationId),
                userId: new mongoose_2.Types.ObjectId(userId),
            }, { read: true }, { new: true });
            if (!notification) {
                this.logger.warn(`[markAsRead] Notification ${notificationId} not found for user ${userId}`);
                throw new common_1.NotFoundException('Notification not found');
            }
            this.notificationsGateway.notifyNotificationRead(userId, notificationId);
            const count = await this.getUnreadCount(userId);
            this.notificationsGateway.sendUnreadCountUpdate(userId, count);
            this.logger.log(`[markAsRead] Marked notification ${notificationId} as read for user ${userId}`);
            return notification;
        }
        catch (error) {
            this.logger.error(`[markAsRead] Error: ${error.message}`);
            throw error;
        }
    }
    async markAllAsRead(userId) {
        try {
            const result = await this.notificationModel.updateMany({ userId: new mongoose_2.Types.ObjectId(userId), read: false }, { read: true });
            this.notificationsGateway.notifyAllRead(userId);
            this.notificationsGateway.sendUnreadCountUpdate(userId, 0);
            this.logger.log(`[markAllAsRead] Marked ${result.modifiedCount} notifications as read for user ${userId}`);
            return { modifiedCount: result.modifiedCount };
        }
        catch (error) {
            this.logger.error(`[markAllAsRead] Error: ${error.message}`);
            throw error;
        }
    }
    async delete(notificationId, userId) {
        try {
            const result = await this.notificationModel.deleteOne({
                _id: new mongoose_2.Types.ObjectId(notificationId),
                userId: new mongoose_2.Types.ObjectId(userId),
            });
            if (result.deletedCount === 0) {
                this.logger.warn(`[delete] Notification ${notificationId} not found for user ${userId}`);
                throw new common_1.NotFoundException('Notification not found');
            }
            this.notificationsGateway.notifyNotificationDeleted(userId, notificationId);
            const count = await this.getUnreadCount(userId);
            this.notificationsGateway.sendUnreadCountUpdate(userId, count);
            this.logger.log(`[delete] Deleted notification ${notificationId} for user ${userId}`);
        }
        catch (error) {
            this.logger.error(`[delete] Error: ${error.message}`);
            throw error;
        }
    }
    async deleteAllRead(userId) {
        try {
            const result = await this.notificationModel.deleteMany({
                userId: new mongoose_2.Types.ObjectId(userId),
                read: true,
            });
            this.logger.log(`[deleteAllRead] Deleted ${result.deletedCount} read notifications for user ${userId}`);
            return { deletedCount: result.deletedCount };
        }
        catch (error) {
            this.logger.error(`[deleteAllRead] Error: ${error.message}`);
            throw error;
        }
    }
    async deleteAllForUser(userId) {
        try {
            const result = await this.notificationModel.deleteMany({
                userId: new mongoose_2.Types.ObjectId(userId),
            });
            this.logger.log(`[deleteAllForUser] Deleted ${result.deletedCount} notifications for user ${userId}`);
            return { deletedCount: result.deletedCount };
        }
        catch (error) {
            this.logger.error(`[deleteAllForUser] Error: ${error.message}`);
            throw error;
        }
    }
    async createInquiryNotification(propertyOwnerId, inquiryId, propertyId, senderName, propertyTitle) {
        return this.create({
            userId: propertyOwnerId,
            type: 'inquiry',
            title: 'New inquiry on your property',
            message: `${senderName} sent an inquiry about ${propertyTitle}`,
            fr: { title: 'Nouvelle demande sur votre logement', message: `${senderName} a envoyé une demande au sujet de ${propertyTitle}` },
            link: `/dashboard/inquiry/${inquiryId}`,
            metadata: {
                propertyId,
                inquiryId,
            },
        });
    }
    async createFavoriteNotification(propertyOwnerId, propertyId, userName, propertyTitle) {
        return this.create({
            userId: propertyOwnerId,
            type: 'favorite',
            title: 'Someone favorited your property',
            message: `${userName} added ${propertyTitle} to their favorites`,
            fr: { title: 'Votre logement a été ajouté aux favoris', message: `${userName} a ajouté ${propertyTitle} à ses favoris` },
            link: `/properties/${propertyId}`,
            metadata: {
                propertyId,
            },
        });
    }
    async createPropertyUpdateNotification(userId, propertyId, propertyTitle, updateType) {
        return this.create({
            userId,
            type: 'property_update',
            title: 'Property status updated',
            message: `${propertyTitle} has been ${updateType}`,
            fr: { title: 'Statut du logement mis à jour', message: `${propertyTitle} : ${updateType}` },
            link: `/properties/${propertyId}`,
            metadata: {
                propertyId,
                updateType,
            },
        });
    }
    async createInquiryResponseNotification(userId, inquiryId, propertyId, agentName, responseSnippet) {
        const message = responseSnippet
            ? `${agentName} replied: ${responseSnippet}`
            : `${agentName} replied to your inquiry.`;
        return this.create({
            userId,
            type: 'inquiry',
            title: 'Agent replied to your inquiry',
            message,
            fr: { title: "L'agent a répondu à votre demande", message: responseSnippet ? `${agentName} a répondu : ${responseSnippet}` : `${agentName} a répondu à votre demande.` },
            link: `/dashboard/inquiry/${inquiryId}`,
            metadata: {
                inquiryId,
                propertyId,
            },
        });
    }
    async notifyBookingRequest(hostId, params) {
        if (hostId && hostId !== 'undefined') {
            try {
                await this.create({
                    userId: hostId,
                    type: notification_schema_1.NotificationType.BOOKING_REQUEST,
                    title: `${params.guestName} wants to book ${params.propertyTitle}`,
                    message: `${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'en')} · Reply in the app`,
                    fr: { title: `${params.guestName} veut réserver ${params.propertyTitle}`, message: `${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'fr')} · Répondez dans l’app` },
                    link: `/hosting/bookings/${params.bookingId}`,
                    metadata: {
                        bookingId: params.bookingId,
                        propertyId: params.propertyId,
                        propertyTitle: params.propertyTitle,
                        guestName: params.guestName,
                        checkIn: params.checkIn,
                        checkOut: params.checkOut,
                    },
                });
            }
            catch (hostErr) {
                this.logger.warn(`Failed to notify host ${hostId} for booking request: ${hostErr?.message}`);
            }
            void this.emailHost('request', params.bookingId);
        }
        if (params.guestId && params.guestId !== 'undefined') {
            try {
                await this.create({
                    userId: params.guestId,
                    type: notification_schema_1.NotificationType.BOOKING_REQUEST,
                    title: `Request sent for ${params.propertyTitle}`,
                    message: `${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'en')} · The host will reply soon`,
                    fr: { title: `Demande envoyée pour ${params.propertyTitle}`, message: `${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'fr')} · L’hôte vous répond bientôt` },
                    link: `/bookings/${params.bookingId}`,
                    metadata: {
                        bookingId: params.bookingId,
                        propertyId: params.propertyId,
                        propertyTitle: params.propertyTitle,
                        checkIn: params.checkIn,
                        checkOut: params.checkOut,
                    },
                });
            }
            catch (guestErr) {
                this.logger.warn(`Failed to notify guest ${params.guestId} for booking request: ${guestErr?.message}`);
            }
        }
    }
    async notifyBookingConfirmed(guestId, params) {
        await this.create({
            userId: guestId,
            type: notification_schema_1.NotificationType.BOOKING_CONFIRMED,
            title: `Confirmed: ${params.propertyTitle}`,
            message: `${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'en')} · Your host is expecting you`,
            fr: { title: `C’est confirmé : ${params.propertyTitle}`, message: `${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'fr')} · Votre hôte vous attend` },
            link: `/bookings/${params.bookingId}`,
            metadata: {
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
                hostName: params.hostName,
                checkIn: params.checkIn,
                checkOut: params.checkOut,
            },
        });
    }
    async notifyBookingRejected(guestId, params) {
        await this.create({
            userId: guestId,
            type: notification_schema_1.NotificationType.BOOKING_REJECTED,
            title: `Request declined: ${params.propertyTitle}`,
            message: `${params.hostName} can't host you ${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'en')}. You weren't charged.`,
            fr: { title: `Demande refusée : ${params.propertyTitle}`, message: `${params.hostName} ne peut pas vous accueillir du ${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'fr')}. Vous n’avez rien payé.` },
            link: `/bookings/${params.bookingId}`,
            metadata: {
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
                checkIn: params.checkIn,
                checkOut: params.checkOut,
            },
        });
    }
    async notifyBookingExpired(params) {
        const { propertyTitle: place, guestName, reason } = params;
        const en = `${params.checkIn} → ${params.checkOut}`;
        const metadata = {
            bookingId: params.bookingId,
            propertyId: params.propertyId,
            propertyTitle: place,
            checkIn: params.checkIn,
            checkOut: params.checkOut,
        };
        const noAnswer = reason === 'host_did_not_respond';
        await this.create({
            userId: params.guestId,
            type: notification_schema_1.NotificationType.BOOKING_CANCELLED,
            title: noAnswer ? 'Request expired' : 'Booking expired',
            message: noAnswer
                ? `The host didn't reply in time to your request for ${place} (${en}). You weren't charged.`
                : `Your booking for ${place} (${en}) wasn't paid in time, so the dates are free again.`,
            fr: {
                title: noAnswer ? 'Demande expirée' : 'Réservation expirée',
                message: noAnswer
                    ? `L’hôte n’a pas répondu à temps à votre demande pour ${place} (${en}). Vous n’avez rien payé.`
                    : `Votre réservation pour ${place} (${en}) n’a pas été payée à temps : les dates sont de nouveau libres.`,
            },
            link: `/bookings/${params.bookingId}`,
            metadata,
        });
        if (!params.hostId || reason === 'payment_timeout')
            return;
        await this.create({
            userId: params.hostId,
            type: notification_schema_1.NotificationType.BOOKING_CANCELLED,
            title: noAnswer ? 'Request expired' : 'Booking expired',
            message: noAnswer
                ? `${guestName}'s request for ${place} (${en}) expired because it wasn't answered in time.`
                : `${guestName} didn't pay in time for ${place} (${en}). The dates are free again.`,
            fr: {
                title: noAnswer ? 'Demande expirée' : 'Réservation expirée',
                message: noAnswer
                    ? `La demande de ${guestName} pour ${place} (${en}) a expiré, faute de réponse à temps.`
                    : `${guestName} n’a pas payé à temps pour ${place} (${en}). Les dates sont de nouveau libres.`,
            },
            link: `/hosting/bookings/${params.bookingId}`,
            metadata,
        });
    }
    async notifyBookingCancelled(params) {
        const cancellerName = params.cancelledByGuest ? params.guestName : params.hostName;
        const otherPartyId = params.cancelledByGuest ? params.hostId : params.guestId;
        const otherPartyMsg = params.cancelledByGuest
            ? `${params.guestName} cancelled · ${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'en')}`
            : `${params.hostName} cancelled · ${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'en')}`;
        await this.create({
            userId: otherPartyId,
            type: notification_schema_1.NotificationType.BOOKING_CANCELLED,
            title: `Cancelled: ${params.propertyTitle}`,
            message: otherPartyMsg,
            fr: { title: `Annulée : ${params.propertyTitle}`, message: `${params.cancelledByGuest ? params.guestName : params.hostName} a annulé · ${(0, push_copy_1.pushDates)(params.checkIn, params.checkOut, 'fr')}` },
            link: `/bookings/${params.bookingId}`,
            metadata: {
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
                checkIn: params.checkIn,
                checkOut: params.checkOut,
            },
        });
        if (params.cancelledByGuest) {
            void this.emailHost('cancelled', params.bookingId, { refundAmount: params.refundAmount });
        }
        if (params.refundAmount && params.refundAmount > 0) {
            await this.notifyRefundProcessed(params.guestId, {
                bookingId: params.bookingId,
                propertyTitle: params.propertyTitle,
                amount: params.refundAmount,
                currency: params.currency ?? 'XAF',
            });
        }
    }
    async notifyBookingCompleted(params) {
        await this.create({
            userId: params.guestId,
            type: notification_schema_1.NotificationType.BOOKING_COMPLETED,
            title: 'Your stay is complete',
            message: `We hope you enjoyed your stay at ${params.propertyTitle}!`,
            fr: { title: 'Votre séjour est terminé', message: `Nous espérons que vous avez apprécié votre séjour à ${params.propertyTitle} !` },
            link: `/bookings/${params.bookingId}`,
            metadata: {
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
            },
        });
        await this.create({
            userId: params.hostId,
            type: notification_schema_1.NotificationType.BOOKING_COMPLETED,
            title: 'Stay completed',
            message: `${params.guestName}'s stay at ${params.propertyTitle} has ended.`,
            fr: { title: 'Séjour terminé', message: `Le séjour de ${params.guestName} à ${params.propertyTitle} est terminé.` },
            link: `/hosting/bookings/${params.bookingId}`,
            metadata: {
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
                guestName: params.guestName,
            },
        });
        await this.notifyReviewRequest({
            guestId: params.guestId,
            hostId: params.hostId,
            bookingId: params.bookingId,
            propertyId: params.propertyId,
            propertyTitle: params.propertyTitle,
            guestName: params.guestName,
        });
    }
    async notifyCheckInReminder(guestId, params) {
        const timeStr = params.checkInTime ? ` at ${params.checkInTime}` : '';
        await this.create({
            userId: guestId,
            type: notification_schema_1.NotificationType.BOOKING_REMINDER,
            title: `Tomorrow: ${params.propertyTitle}`,
            message: `Check-in${timeStr || ' tomorrow'}. Your host's details are in the app.`,
            fr: { title: `Demain : ${params.propertyTitle}`, message: `Arrivée${params.checkInTime ? ` à partir de ${params.checkInTime}` : ' demain'}. Les coordonnées de l’hôte sont dans l’app.` },
            link: `/bookings/${params.bookingId}`,
            metadata: {
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
                checkIn: params.checkIn,
            },
        });
    }
    async notifyReviewRequest(params) {
        await this.create({
            userId: params.guestId,
            type: notification_schema_1.NotificationType.REVIEW_REQUEST,
            title: 'How was your stay?',
            message: `Share your experience at ${params.propertyTitle} — your review helps other travellers.`,
            fr: { title: "Comment s'est passé votre séjour ?", message: `Racontez votre séjour à ${params.propertyTitle} : votre avis aide les autres voyageurs.` },
            link: `/bookings/${params.bookingId}/review`,
            metadata: {
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
            },
        });
        await this.create({
            userId: params.hostId,
            type: notification_schema_1.NotificationType.REVIEW_REQUEST,
            title: 'Review your guest',
            message: `How was ${params.guestName} as a guest? Leave a review to help other hosts.`,
            fr: { title: 'Évaluez votre voyageur', message: `Comment s'est passé le séjour avec ${params.guestName} ? Laissez un avis pour aider les autres hôtes.` },
            link: `/hosting/bookings/${params.bookingId}/review`,
            metadata: {
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
                guestName: params.guestName,
            },
        });
    }
    async notifyReviewReceived(hostId, params) {
        await this.create({
            userId: hostId,
            type: notification_schema_1.NotificationType.REVIEW_RECEIVED,
            title: `New ${params.rating}★ review on ${params.propertyTitle}`,
            message: `${params.guestName} left a review for ${params.propertyTitle}. ` +
                `It will be published once both sides have reviewed.`,
            fr: { title: `Nouvel avis ${params.rating}★ sur ${params.propertyTitle}`, message: `${params.guestName} a laissé un avis sur ${params.propertyTitle}. Il sera publié quand vous aurez tous les deux laissé le vôtre.` },
            link: `/hosting/reviews/${params.reviewId}`,
            metadata: {
                reviewId: params.reviewId,
                bookingId: params.bookingId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
                guestName: params.guestName,
            },
        });
    }
    async notifyReviewsPublished(params) {
        const sharedMeta = {
            bookingId: params.bookingId,
            propertyId: params.propertyId,
            propertyTitle: params.propertyTitle,
        };
        await Promise.all([
            this.create({
                userId: params.guestId,
                type: notification_schema_1.NotificationType.REVIEW_PUBLISHED,
                title: 'Your review is now public',
                message: `Reviews for your stay at ${params.propertyTitle} are now visible to everyone.`,
                fr: { title: 'Votre avis est maintenant public', message: `Les avis sur votre séjour à ${params.propertyTitle} sont maintenant visibles par tous.` },
                link: `/bookings/${params.bookingId}/review`,
                metadata: sharedMeta,
            }),
            this.create({
                userId: params.hostId,
                type: notification_schema_1.NotificationType.REVIEW_PUBLISHED,
                title: 'Reviews published',
                message: `Reviews for the stay at ${params.propertyTitle} are now visible.`,
                fr: { title: 'Avis publiés', message: `Les avis sur le séjour à ${params.propertyTitle} sont maintenant visibles.` },
                link: `/hosting/reviews`,
                metadata: sharedMeta,
            }),
        ]);
    }
    async notifyReviewResponse(guestId, params) {
        await this.create({
            userId: guestId,
            type: notification_schema_1.NotificationType.REVIEW_RESPONSE,
            title: `${params.hostName} responded to your review`,
            message: `The host of ${params.propertyTitle} has responded to your review.`,
            fr: { title: `${params.hostName} a répondu à votre avis`, message: `L'hôte de ${params.propertyTitle} a répondu à votre avis.` },
            link: `/reviews/${params.reviewId}`,
            metadata: {
                reviewId: params.reviewId,
                propertyId: params.propertyId,
                propertyTitle: params.propertyTitle,
            },
        });
    }
    async notifyPaymentReceived(hostId, params) {
        const day = params.availableOn && new Date(params.availableOn.getTime() + 3_600_000).toISOString().split('T')[0];
        const when = day ? ` You can withdraw it from ${day}, about a day after check-in.` : '';
        const quand = day ? ` Vous pourrez le retirer à partir du ${day}, environ un jour après l'arrivée.` : '';
        await this.create({
            userId: hostId,
            type: notification_schema_1.NotificationType.PAYMENT_RECEIVED,
            title: `${Number(params.amount).toLocaleString('en-US')} ${params.currency} received`,
            message: `${params.guestName} · ${params.propertyTitle}.${when}`,
            link: `/hosting/bookings/${params.bookingId}`,
            metadata: {
                bookingId: params.bookingId,
                propertyTitle: params.propertyTitle,
                guestName: params.guestName,
                amount: params.amount,
                currency: params.currency,
            },
        }, {
            title: `${Number(params.amount).toLocaleString('fr-FR')} ${params.currency} reçus`,
            message: `${params.guestName} · ${params.propertyTitle}.${quand}`,
        });
        void this.emailHost('booked', params.bookingId, { availableOn: params.availableOn, earnings: params.amount });
    }
    async notifyRefundProcessed(guestId, params) {
        await this.create({
            userId: guestId,
            type: notification_schema_1.NotificationType.REFUND_PROCESSED,
            title: `Refund of ${Number(params.amount).toLocaleString('en-US')} ${params.currency}`,
            message: `For your ${params.forStay ? 'stay' : 'cancelled booking'} at ${params.propertyTitle}. It can take a few days to show.`,
            fr: { title: `Remboursement de ${Number(params.amount).toLocaleString('fr-FR')} ${params.currency}`, message: `Pour votre ${params.forStay ? 'séjour' : 'réservation annulée'} à ${params.propertyTitle}. Il peut mettre quelques jours à apparaître.` },
            link: `/bookings/${params.bookingId}`,
            metadata: {
                bookingId: params.bookingId,
                propertyTitle: params.propertyTitle,
                amount: params.amount,
                currency: params.currency,
            },
        });
    }
    async adminSendNotification(adminId, dto) {
        this.logger.log(`[Admin] Admin ${adminId} sending notification: target=${dto.target}, channel=${dto.channel}`);
        const users = await this.resolveTargetUsers(dto);
        if (users.length === 0) {
            this.logger.warn(`[Admin] No users found for target=${dto.target}`);
            return { sent: 0, channel: dto.channel ?? 'push', target: dto.target };
        }
        const channel = dto.channel ?? admin_send_notification_dto_1.AdminNotifChannel.PUSH;
        const type = dto.type ?? notification_schema_1.NotificationType.SYSTEM;
        let sentCount = 0;
        if (channel === admin_send_notification_dto_1.AdminNotifChannel.PUSH || channel === admin_send_notification_dto_1.AdminNotifChannel.BOTH) {
            const userIds = users.map(u => u._id.toString());
            try {
                await this.createBulk(userIds, {
                    type,
                    title: dto.title,
                    message: dto.message,
                    link: dto.link,
                    metadata: {
                        ...dto.metadata,
                        sentByAdmin: adminId,
                    },
                });
                sentCount = userIds.length;
                this.logger.log(`[Admin] Push notifications sent to ${userIds.length} users`);
            }
            catch (err) {
                this.logger.error(`[Admin] Bulk push send failed: ${err?.message}`);
            }
            for (const uid of userIds) {
                try {
                    await this.pushNotificationsService.sendToUser(uid, {
                        title: dto.title,
                        body: dto.message,
                        data: { route: dto.link },
                    });
                }
                catch (pushErr) {
                    this.logger.warn(`[Admin] Push to user ${uid} failed: ${pushErr?.message}`);
                }
            }
        }
        if (channel === admin_send_notification_dto_1.AdminNotifChannel.EMAIL || channel === admin_send_notification_dto_1.AdminNotifChannel.BOTH) {
            let emailsSent = 0;
            for (const user of users) {
                const email = user.email;
                if (!email)
                    continue;
                try {
                    const displayName = user.name ?? '';
                    await this.emailService.sendAdminNotificationEmail(email, displayName, dto.title, dto.message, dto.link);
                    emailsSent++;
                }
                catch (emailErr) {
                    this.logger.warn(`[Admin] Email to ${email} failed: ${emailErr?.message}`);
                }
            }
            this.logger.log(`[Admin] Emails sent: ${emailsSent}/${users.length}`);
            if (channel === admin_send_notification_dto_1.AdminNotifChannel.EMAIL) {
                sentCount = emailsSent;
            }
        }
        return {
            sent: sentCount,
            channel,
            target: dto.target === admin_send_notification_dto_1.AdminNotifTarget.ROLE
                ? `role:${dto.role}`
                : dto.target === admin_send_notification_dto_1.AdminNotifTarget.USERS
                    ? `users:${dto.userIds?.length ?? 0}`
                    : 'all',
        };
    }
    async resolveTargetUsers(dto) {
        const projection = { _id: 1, email: 1, name: 1 };
        switch (dto.target) {
            case admin_send_notification_dto_1.AdminNotifTarget.ALL:
                return this.userModel.find({}, projection).lean().exec();
            case admin_send_notification_dto_1.AdminNotifTarget.ROLE:
                if (!dto.role)
                    throw new common_1.BadRequestException('Role is required when target is "role"');
                return this.userModel.find({ role: dto.role }, projection).lean().exec();
            case admin_send_notification_dto_1.AdminNotifTarget.USERS:
                if (!dto.userIds?.length)
                    throw new common_1.BadRequestException('userIds required when target is "users"');
                const objectIds = dto.userIds
                    .filter(id => mongoose_2.Types.ObjectId.isValid(id))
                    .map(id => new mongoose_2.Types.ObjectId(id));
                return this.userModel.find({ _id: { $in: objectIds } }, projection).lean().exec();
            default:
                throw new common_1.BadRequestException(`Unknown target: ${dto.target}`);
        }
    }
    async notifyAdmins(params) {
        try {
            const admins = await this.userModel
                .find({ role: user_schema_1.UserRole.ADMIN, isActive: { $ne: false } }, { _id: 1, email: 1, name: 1 })
                .lean()
                .exec();
            if (!admins.length) {
                this.logger.error(`[AdminAlert] No admin account to alert: ${params.title} — ${params.message}`);
                return;
            }
            const ids = admins.map((a) => String(a._id));
            await this.createBulk(ids, {
                type: notification_schema_1.NotificationType.SYSTEM,
                title: params.title,
                message: params.message,
                link: params.link,
                metadata: { ...(params.metadata ?? {}), adminAlert: true },
            });
            for (const a of admins) {
                this.pushNotificationsService
                    .sendToUser(String(a._id), { title: params.title, body: params.message, data: { route: params.link } })
                    .catch(() => undefined);
                if (a.email) {
                    this.emailService
                        .sendAdminNotificationEmail(a.email, a.name || a.email, params.title, params.message, params.link)
                        .catch((e) => this.logger.warn(`[AdminAlert] email to ${a.email} failed: ${e?.message}`));
                }
            }
            this.logger.warn(`[AdminAlert] ${params.title} — sent to ${ids.length} admin(s)`);
        }
        catch (err) {
            this.logger.error(`[AdminAlert] failed (${params.title}): ${err?.message}`);
        }
    }
    getAdminStats() {
        return this.notificationsGateway.getGatewayStats();
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = NotificationsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(notification_schema_1.Notification.name)),
    __param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(2, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        notifications_gateway_1.NotificationsGateway,
        push_notifications_service_1.PushNotificationsService,
        email_service_1.EmailService])
], NotificationsService);
//# sourceMappingURL=notifications.service.js.map