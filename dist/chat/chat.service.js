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
var ChatService_1;
var _a, _b, _c, _d;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatService = void 0;
const common_1 = require("@nestjs/common");
const host_plans_service_1 = require("../host-plans/host-plans.service");
const core_1 = require("@nestjs/core");
const notifications_service_1 = require("../notifications/notifications.service");
const off_platform_1 = require("./off-platform");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const conversation_schema_1 = require("./schemas/conversation.schema");
const message_schema_1 = require("./schemas/message.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const user_schema_1 = require("../users/schemas/user.schema");
let ChatService = ChatService_1 = class ChatService {
    conversationModel;
    messageModel;
    propertyModel;
    userModel;
    hostPlans;
    moduleRef;
    logger = new common_1.Logger(ChatService_1.name);
    constructor(conversationModel, messageModel, propertyModel, userModel, hostPlans, moduleRef) {
        this.conversationModel = conversationModel;
        this.messageModel = messageModel;
        this.propertyModel = propertyModel;
        this.userModel = userModel;
        this.hostPlans = hostPlans;
        this.moduleRef = moduleRef;
    }
    async onModuleInit() {
        try {
            const col = this.conversationModel.collection;
            const indexes = await col.indexes();
            const badIndex = indexes.find(idx => idx.name === 'participants.userId_1_propertyId_1');
            if (badIndex && badIndex.unique) {
                this.logger.warn('Dropping legacy unique index participants.userId_1_propertyId_1');
                await col.dropIndex('participants.userId_1_propertyId_1');
            }
        }
        catch (e) {
        }
    }
    async supportAccountId() {
        const configured = process.env.SUPPORT_USER_ID;
        if (configured && mongoose_2.Types.ObjectId.isValid(configured)) {
            const found = await this.userModel.findById(configured).select('_id').lean();
            if (found)
                return String(found._id);
        }
        const admin = await this.userModel
            .findOne({ role: 'admin', isActive: { $ne: false } })
            .sort({ createdAt: 1 })
            .select('_id')
            .lean();
        return admin ? String(admin._id) : null;
    }
    supportAccount() {
        return this.supportAccountId();
    }
    async assertSupportConversation(conversationId) {
        if (!mongoose_2.Types.ObjectId.isValid(conversationId))
            throw new common_1.NotFoundException('Conversation not found');
        const found = await this.conversationModel.exists({ _id: conversationId, isSupport: true });
        if (!found)
            throw new common_1.NotFoundException('Support conversation not found');
    }
    async clearUnread(conversationId, userId) {
        await this.conversationModel.updateOne({ _id: conversationId, 'participants.userId': new mongoose_2.Types.ObjectId(userId) }, { $set: { 'participants.$.unreadCount': 0, 'participants.$.lastReadAt': new Date() } }).exec();
    }
    async createSupportConversation(userId) {
        const supportId = await this.supportAccountId();
        if (!supportId)
            throw new common_1.NotFoundException('Support chat is not available right now');
        if (supportId === String(userId))
            throw new common_1.BadRequestException('You are the support account');
        const me = new mongoose_2.Types.ObjectId(userId);
        const them = new mongoose_2.Types.ObjectId(supportId);
        const populate = (q) => q
            .populate('participants.userId', 'name profilePicture')
            .populate('propertyId', 'title images price address city');
        const existing = await populate(this.conversationModel.findOne({ 'participants.userId': { $all: [me, them] }, isSupport: true })).exec();
        if (existing)
            return existing;
        const older = await this.conversationModel.findOneAndUpdate({ 'participants.userId': { $all: [me, them] }, propertyId: { $exists: false }, isSupport: { $ne: true } }, { $set: { isSupport: true } }, { new: true });
        if (older)
            return populate(this.conversationModel.findById(older._id)).exec();
        const conversation = await this.conversationModel.create({
            participants: [
                { userId: me, unreadCount: 0, joinedAt: new Date() },
                { userId: them, unreadCount: 0, joinedAt: new Date() },
            ],
            isSupport: true,
            messagesCount: 0,
        });
        this.logger.log(`Created support conversation: ${conversation._id}`);
        return conversation;
    }
    async createConversation(userId, dto) {
        try {
            const { participantId, propertyId, initialMessage } = dto;
            if (userId === participantId) {
                throw new common_1.BadRequestException('You cannot start a conversation with yourself');
            }
            if (!mongoose_2.Types.ObjectId.isValid(userId) || !mongoose_2.Types.ObjectId.isValid(participantId)) {
                throw new common_1.BadRequestException('Invalid user ID format');
            }
            if (propertyId && !mongoose_2.Types.ObjectId.isValid(propertyId)) {
                throw new common_1.BadRequestException('Invalid property ID format');
            }
            const [user, participant] = await Promise.all([
                this.userModel.findById(userId),
                this.userModel.findById(participantId),
            ]);
            if (!user || !participant) {
                throw new common_1.NotFoundException('User not found');
            }
            if (propertyId) {
                const property = await this.propertyModel.findById(propertyId);
                if (!property) {
                    throw new common_1.NotFoundException('Property not found');
                }
            }
            const existingConversation = await this.findExistingConversation(userId, participantId, propertyId);
            if (existingConversation) {
                this.logger.log(`Found existing conversation: ${existingConversation._id}`);
                return existingConversation;
            }
            await this.assertCanContact(userId, participantId);
            const participants = [
                {
                    userId: new mongoose_2.Types.ObjectId(userId),
                    unreadCount: 0,
                    joinedAt: new Date(),
                },
                {
                    userId: new mongoose_2.Types.ObjectId(participantId),
                    unreadCount: initialMessage ? 1 : 0,
                    joinedAt: new Date(),
                },
            ];
            const conversation = await this.conversationModel.create({
                participants,
                propertyId: propertyId ? new mongoose_2.Types.ObjectId(propertyId) : undefined,
                messagesCount: 0,
            });
            if (initialMessage) {
                await this.sendMessage(userId, {
                    conversationId: conversation._id.toString(),
                    content: initialMessage,
                    type: message_schema_1.MessageType.TEXT,
                });
            }
            this.logger.log(`Created conversation: ${conversation._id}`);
            return conversation;
        }
        catch (error) {
            if (error?.code === 11000) {
                this.logger.warn('Duplicate key error on conversation creation, fetching existing conversation');
                const existing = await this.findExistingConversation(userId, dto.participantId, dto.propertyId);
                if (existing)
                    return existing;
            }
            this.logger.error('Error creating conversation:', error);
            throw error;
        }
    }
    async assertCanContact(fromId, toId) {
        if (String(fromId) === String(toId))
            return;
        const people = await this.userModel
            .find({ _id: { $in: [fromId, toId] } })
            .select('+blockedUsers deletedAt')
            .lean()
            .exec();
        const blocks = (id, other) => (people.find((p) => String(p._id) === String(id))?.blockedUsers ?? []).some((b) => String(b) === String(other));
        if (people.find((p) => String(p._id) === String(toId))?.deletedAt) {
            throw new common_1.ForbiddenException({ message: 'This account no longer exists', code: 'ACCOUNT_DELETED' });
        }
        if (blocks(fromId, toId)) {
            throw new common_1.ForbiddenException({ message: 'You blocked this person. Unblock them to write to them.', code: 'YOU_BLOCKED' });
        }
        if (blocks(toId, fromId)) {
            throw new common_1.ForbiddenException({ message: 'You can’t contact this person', code: 'CANNOT_CONTACT' });
        }
    }
    async blockUser(userId, otherId) {
        if (!mongoose_2.Types.ObjectId.isValid(otherId))
            throw new common_1.NotFoundException('User not found');
        if (String(userId) === String(otherId))
            throw new common_1.BadRequestException('You cannot block yourself');
        const other = await this.userModel.findById(otherId).select('role deletedAt').lean().exec();
        if (!other)
            throw new common_1.NotFoundException('User not found');
        if (other.role === 'admin' || (await this.supportAccountId()) === String(otherId)) {
            throw new common_1.BadRequestException({ message: 'HoroHouse support can’t be blocked', code: 'SUPPORT' });
        }
        await this.userModel.updateOne({ _id: userId }, { $addToSet: { blockedUsers: new mongoose_2.Types.ObjectId(otherId) } });
        return { blocked: true };
    }
    async unblockUser(userId, otherId) {
        if (!mongoose_2.Types.ObjectId.isValid(otherId))
            throw new common_1.NotFoundException('User not found');
        await this.userModel.updateOne({ _id: userId }, { $pull: { blockedUsers: new mongoose_2.Types.ObjectId(otherId) } });
        return { blocked: false };
    }
    async blockedUsers(userId) {
        const me = await this.userModel.findById(userId).select('+blockedUsers').lean().exec();
        const ids = me?.blockedUsers ?? [];
        if (!ids.length)
            return [];
        const people = await this.userModel.find({ _id: { $in: ids }, deletedAt: { $exists: false } }).select('name profilePicture').lean().exec();
        return people.map((p) => ({ _id: String(p._id), name: p.name, profilePicture: p.profilePicture ?? undefined }));
    }
    async hasBlocked(userId, otherId) {
        if (!mongoose_2.Types.ObjectId.isValid(otherId))
            return false;
        return !!(await this.userModel.exists({ _id: userId, blockedUsers: new mongoose_2.Types.ObjectId(otherId) }));
    }
    async findExistingConversation(userId1, userId2, propertyId) {
        const u1 = new mongoose_2.Types.ObjectId(userId1);
        const u2 = new mongoose_2.Types.ObjectId(userId2);
        if (propertyId) {
            const propConv = await this.conversationModel
                .findOne({
                'participants.userId': { $all: [u1, u2] },
                propertyId: new mongoose_2.Types.ObjectId(propertyId),
                isSupport: { $ne: true },
            })
                .populate('participants.userId', 'name profilePicture')
                .populate('propertyId', 'title images price address city')
                .exec();
            if (propConv)
                return propConv;
        }
        return this.conversationModel
            .findOne({
            'participants.userId': { $all: [u1, u2] },
            isSupport: { $ne: true },
        })
            .populate('participants.userId', 'name profilePicture')
            .populate('propertyId', 'title images price address city')
            .exec();
    }
    async getConversations(userId, query) {
        try {
            const { page = 1, limit = 20, includeArchived = false, filter } = query;
            const skip = (page - 1) * limit;
            const matchQuery = {
                'participants.userId': new mongoose_2.Types.ObjectId(userId),
            };
            const me = new mongoose_2.Types.ObjectId(userId);
            if (!includeArchived) {
                matchQuery.archivedBy = { $ne: me };
            }
            matchQuery.$expr = {
                $not: {
                    $let: {
                        vars: { mine: { $first: { $filter: { input: '$participants', cond: { $eq: ['$$this.userId', me] } } } } },
                        in: {
                            $and: [
                                { $gt: ['$$mine.clearedAt', null] },
                                { $gte: ['$$mine.clearedAt', { $ifNull: ['$lastMessage.createdAt', new Date(0)] }] },
                            ],
                        },
                    },
                },
            };
            if (query.onlySupport)
                matchQuery.isSupport = true;
            if (filter === 'unread') {
                matchQuery['participants'] = {
                    $elemMatch: {
                        userId: new mongoose_2.Types.ObjectId(userId),
                        unreadCount: { $gt: 0 },
                    },
                };
            }
            const [conversations, total] = await Promise.all([
                this.conversationModel
                    .find(matchQuery)
                    .populate('participants.userId', 'name profilePicture')
                    .populate('propertyId', 'title images price address city')
                    .sort({ 'lastMessage.createdAt': -1 })
                    .skip(skip)
                    .limit(limit)
                    .lean()
                    .exec(),
                this.conversationModel.countDocuments(matchQuery),
            ]);
            const resolveId = (raw) => {
                if (!raw)
                    return '';
                if (typeof raw === 'string')
                    return raw;
                if (raw._id)
                    return raw._id.toString();
                if (typeof raw.toString === 'function')
                    return raw.toString();
                return '';
            };
            const formattedConversations = conversations.map(conv => {
                const currentUserParticipant = conv.participants.find(p => resolveId(p.userId) === userId);
                const otherParticipant = conv.participants.find(p => resolveId(p.userId) !== userId);
                return {
                    ...conv,
                    unreadCount: currentUserParticipant?.unreadCount || 0,
                    otherUser: otherParticipant?.userId,
                };
            });
            if (this.hostPlans && (await this.supportAccountId()) === String(userId)) {
                const tiers = await this.hostPlans.supportTiers(formattedConversations.map((c) => resolveId(c.otherUser)).filter(Boolean));
                for (const c of formattedConversations) {
                    const tier = tiers[resolveId(c.otherUser)];
                    if (tier && tier !== 'standard')
                        c.supportTier = tier;
                }
                const rank = (c) => (c.supportTier === 'dedicated' ? 0 : c.supportTier === 'priority' ? 1 : 2);
                formattedConversations.sort((a, b) => (a.unreadCount > 0 && b.unreadCount > 0 ? rank(a) - rank(b) : 0));
            }
            return {
                conversations: formattedConversations,
                total,
                page,
                totalPages: Math.ceil(total / limit),
            };
        }
        catch (error) {
            this.logger.error('Error getting conversations:', error);
            throw error;
        }
    }
    async getConversation(conversationId, userId) {
        if (!mongoose_2.Types.ObjectId.isValid(conversationId)) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        const conversation = await this.conversationModel
            .findById(conversationId)
            .populate('participants.userId', 'name profilePicture')
            .populate('propertyId', 'title images price address city')
            .exec();
        if (!conversation) {
            throw new common_1.NotFoundException('Conversation not found');
        }
        const isParticipant = conversation.participants.some(p => String(p.userId?._id ?? p.userId ?? '') === userId);
        if (!isParticipant) {
            throw new common_1.ForbiddenException('You are not a participant in this conversation');
        }
        return conversation;
    }
    async sendMessage(userId, dto) {
        try {
            const { conversationId, content, type = message_schema_1.MessageType.TEXT, attachments = [], propertyId, replyTo } = dto;
            const conversation = await this.getConversation(conversationId, userId);
            let recipient = conversation.participants.find(p => !!p.userId && String(p.userId?._id ?? p.userId) !== userId);
            if (!recipient && conversation.participants.length > 0) {
                recipient = conversation.participants[0];
            }
            if (!recipient) {
                throw new common_1.BadRequestException('Recipient not found');
            }
            await this.assertCanContact(userId, String(recipient.userId?._id ?? recipient.userId));
            let propertyReference;
            if (propertyId) {
                const property = await this.propertyModel.findById(propertyId);
                if (property) {
                    propertyReference = {
                        propertyId: property._id,
                        title: property.title,
                        price: property.price,
                        image: property.images?.[0]?.url || '',
                        address: property.address,
                        city: property.city,
                    };
                }
            }
            const recipientId = String(recipient.userId?._id ?? recipient.userId);
            const safety = conversation.isSupport ? null : (0, off_platform_1.offPlatformReason)(content);
            const flagged = safety && !(await this.havePaidBooking(userId, recipientId)) ? safety : null;
            const message = await this.messageModel.create({
                conversationId: new mongoose_2.Types.ObjectId(conversationId),
                senderId: new mongoose_2.Types.ObjectId(userId),
                recipientId: recipient.userId?._id ?? recipient.userId,
                type,
                content,
                attachments: attachments || [],
                propertyReference,
                replyTo: replyTo ? new mongoose_2.Types.ObjectId(replyTo) : undefined,
                status: message_schema_1.MessageStatus.SENT,
                ...(flagged ? { metadata: { offPlatform: flagged } } : {}),
            });
            if (flagged)
                await this.noteOffPlatform(conversationId, userId, flagged);
            await this.conversationModel.findByIdAndUpdate(conversationId, {
                $set: {
                    lastMessage: {
                        content: content || `Sent a ${type}`,
                        senderId: new mongoose_2.Types.ObjectId(userId),
                        createdAt: message.createdAt,
                        type,
                    },
                },
                $inc: {
                    messagesCount: 1,
                    [`participants.$[elem].unreadCount`]: 1,
                },
            }, {
                arrayFilters: [{ 'elem.userId': recipient.userId?._id ?? recipient.userId }],
            });
            this.logger.log(`Message sent: ${message._id} in conversation ${conversationId}`);
            await message.populate('senderId', 'name profilePicture');
            return message;
        }
        catch (error) {
            this.logger.error('Error sending message:', error);
            throw error;
        }
    }
    async havePaidBooking(a, b) {
        try {
            const Booking = this.messageModel.db.models['Booking'];
            if (!Booking || !mongoose_2.Types.ObjectId.isValid(a) || !mongoose_2.Types.ObjectId.isValid(b))
                return false;
            const A = new mongoose_2.Types.ObjectId(a);
            const B = new mongoose_2.Types.ObjectId(b);
            const found = await Booking.exists({
                $or: [{ guestId: A, hostId: B }, { guestId: B, hostId: A }],
                paymentStatus: 'paid',
                status: { $nin: ['cancelled', 'rejected'] },
            });
            return !!found;
        }
        catch {
            return false;
        }
    }
    async noteOffPlatform(conversationId, senderId, reason) {
        try {
            await this.conversationModel.updateOne({ _id: new mongoose_2.Types.ObjectId(conversationId) }, { $set: { 'metadata.offPlatformAt': new Date(), 'metadata.offPlatformReason': reason } });
            const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
            const count = await this.messageModel.countDocuments({
                senderId: new mongoose_2.Types.ObjectId(senderId),
                'metadata.offPlatform': { $exists: true },
                createdAt: { $gte: since },
            });
            if (count !== off_platform_1.OFF_PLATFORM_ALERT_AT)
                return;
            let notifications = null;
            try {
                notifications = this.moduleRef?.get(notifications_service_1.NotificationsService, { strict: false }) ?? null;
            }
            catch {
                notifications = null;
            }
            const sender = await this.userModel.findById(senderId).select('name role').lean().exec();
            await notifications?.notifyAdmins({
                title: 'Chat: asking to talk or pay outside HoroHouse',
                message: `${sender?.name ?? 'Someone'} (${sender?.role ?? 'user'}) sent ${count} messages in 30 days with a phone number, email, WhatsApp or a request to pay outside the app, before any paid booking. Check the account.`,
                link: `/admin/users/${senderId}`,
                metadata: { kind: 'off_platform_chat', userId: senderId, count, lastReason: reason, conversationId },
            });
            this.logger.warn(`Off-platform chat alert for user ${senderId} (${count} in 30 days)`);
        }
        catch (e) {
            this.logger.error(`Off-platform note failed: ${e?.message}`);
        }
    }
    async getMessages(conversationId, userId, query) {
        try {
            const conv = await this.getConversation(conversationId, userId);
            const mine = (conv?.participants ?? []).find((p) => String(p.userId?._id ?? p.userId) === String(userId));
            const { page = 1, limit = 50, before } = query;
            const skip = (page - 1) * limit;
            const matchQuery = {
                conversationId: new mongoose_2.Types.ObjectId(conversationId),
                isDeleted: false,
            };
            if (before) {
                const beforeMessage = await this.messageModel.findById(before);
                if (beforeMessage) {
                    matchQuery.createdAt = { $lt: beforeMessage.createdAt };
                }
            }
            if (mine?.clearedAt) {
                matchQuery.createdAt = { ...(matchQuery.createdAt ?? {}), $gt: new Date(mine.clearedAt) };
            }
            const [messages, total] = await Promise.all([
                this.messageModel
                    .find(matchQuery)
                    .populate('senderId', 'name profilePicture')
                    .populate('recipientId', 'name profilePicture')
                    .populate('replyTo')
                    .sort({ createdAt: -1 })
                    .skip(skip)
                    .limit(limit)
                    .lean()
                    .exec(),
                this.messageModel.countDocuments(matchQuery),
            ]);
            return {
                messages: messages.reverse(),
                total,
                page,
                totalPages: Math.ceil(total / limit),
                hasMore: skip + messages.length < total,
            };
        }
        catch (error) {
            this.logger.error('Error getting messages:', error);
            throw error;
        }
    }
    async markMessagesAsRead(conversationId, userId, messageIds) {
        try {
            await this.getConversation(conversationId, userId);
            messageIds = (messageIds ?? []).filter((id) => mongoose_2.Types.ObjectId.isValid(id));
            const now = new Date();
            await this.messageModel.updateMany({
                _id: { $in: messageIds.map(id => new mongoose_2.Types.ObjectId(id)) },
                recipientId: new mongoose_2.Types.ObjectId(userId),
                status: { $ne: message_schema_1.MessageStatus.READ },
            }, {
                $set: {
                    status: message_schema_1.MessageStatus.READ,
                    readAt: now,
                },
            });
            await this.conversationModel.updateOne({
                _id: new mongoose_2.Types.ObjectId(conversationId),
                'participants.userId': new mongoose_2.Types.ObjectId(userId),
            }, {
                $set: {
                    'participants.$.unreadCount': 0,
                    'participants.$.lastReadAt': now,
                },
            });
            this.logger.log(`Marked ${messageIds.length} messages as read in ${conversationId}`);
        }
        catch (error) {
            this.logger.error('Error marking messages as read:', error);
            throw error;
        }
    }
    async updateMessageStatus(messageId, status) {
        await this.messageModel.findByIdAndUpdate(messageId, {
            status,
            ...(status === message_schema_1.MessageStatus.DELIVERED && { deliveredAt: new Date() }),
            ...(status === message_schema_1.MessageStatus.READ && { readAt: new Date() }),
        });
    }
    async editMessage(messageId, userId, dto) {
        const message = await this.messageModel.findById(messageId);
        if (!message) {
            throw new common_1.NotFoundException('Message not found');
        }
        if (message.senderId.toString() !== userId) {
            throw new common_1.ForbiddenException('You can only edit your own messages');
        }
        if (message.isDeleted) {
            throw new common_1.BadRequestException('This message was deleted');
        }
        const content = String(dto.content ?? '').trim();
        if (!content) {
            throw new common_1.BadRequestException('A message cannot be empty');
        }
        const updatedMessage = await this.messageModel.findByIdAndUpdate(messageId, {
            content,
            isEdited: true,
            editedAt: new Date(),
        }, { new: true }).populate('senderId', 'name profilePicture');
        await this.conversationModel.updateOne({ _id: message.conversationId, 'lastMessage.createdAt': message.createdAt, 'lastMessage.senderId': message.senderId }, { $set: { 'lastMessage.content': content } });
        if (!updatedMessage) {
            throw new common_1.NotFoundException('Message not found after update');
        }
        return updatedMessage;
    }
    async deleteMessage(messageId, userId) {
        const message = await this.messageModel.findById(messageId);
        if (!message) {
            throw new common_1.NotFoundException('Message not found');
        }
        if (message.senderId.toString() !== userId) {
            throw new common_1.ForbiddenException('You can only delete your own messages');
        }
        await this.messageModel.findByIdAndUpdate(messageId, {
            isDeleted: true,
            deletedAt: new Date(),
            content: '',
            attachments: [],
        });
        const conv = await this.conversationModel.findById(message.conversationId).select('lastMessage').lean();
        if (conv?.lastMessage && new Date(conv.lastMessage.createdAt).getTime() === new Date(message.createdAt).getTime()) {
            const prev = await this.messageModel
                .findOne({ conversationId: message.conversationId, isDeleted: false })
                .sort({ createdAt: -1 })
                .lean();
            await this.conversationModel.updateOne({ _id: message.conversationId }, prev
                ? { $set: { lastMessage: { content: prev.content || (prev.attachments?.length ? '📷' : ''), senderId: prev.senderId, createdAt: prev.createdAt, type: prev.type } } }
                : { $unset: { lastMessage: 1 } });
        }
        return String(message.conversationId);
    }
    async participantIds(conversationId) {
        const conv = await this.conversationModel.findById(conversationId).select('participants.userId').lean();
        return (conv?.participants ?? []).map((p) => String(p.userId));
    }
    async archiveConversation(conversationId, userId, archive) {
        const conversation = await this.getConversation(conversationId, userId);
        const userObjectId = new mongoose_2.Types.ObjectId(userId);
        if (archive) {
            await this.conversationModel.findByIdAndUpdate(conversationId, { $addToSet: { archivedBy: userObjectId } });
        }
        else {
            await this.conversationModel.findByIdAndUpdate(conversationId, { $pull: { archivedBy: userObjectId } });
        }
        const updatedConversation = await this.conversationModel
            .findById(conversationId)
            .populate('participants.userId', 'name profilePicture')
            .populate('propertyId', 'title images price address city')
            .exec();
        if (!updatedConversation) {
            throw new common_1.NotFoundException('Conversation not found after update');
        }
        return updatedConversation;
    }
    async deleteConversation(conversationId, userId) {
        await this.getConversation(conversationId, userId);
        const me = new mongoose_2.Types.ObjectId(userId);
        await this.conversationModel.updateOne({ _id: conversationId, 'participants.userId': me }, { $set: { 'participants.$.clearedAt': new Date(), 'participants.$.unreadCount': 0 }, $pull: { archivedBy: me } });
    }
    async getUnreadCount(userId) {
        const conversations = await this.conversationModel.find({
            'participants.userId': new mongoose_2.Types.ObjectId(userId),
        });
        let totalUnread = 0;
        for (const conv of conversations) {
            const userParticipant = conv.participants.find(p => p.userId.toString() === userId);
            if (userParticipant) {
                totalUnread += userParticipant.unreadCount;
            }
        }
        return totalUnread;
    }
    async updateTypingIndicator(conversationId, userId, isTyping) {
        await this.conversationModel.findByIdAndUpdate(conversationId, {
            $set: {
                [`typingUsers.${userId}`]: isTyping,
            },
        });
    }
    async updateOnlineStatus(userId, status) {
        await this.conversationModel.updateMany({ 'participants.userId': new mongoose_2.Types.ObjectId(userId) }, {
            $set: {
                [`onlineStatus.${userId}`]: status,
            },
        });
    }
};
exports.ChatService = ChatService;
exports.ChatService = ChatService = ChatService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(conversation_schema_1.Conversation.name)),
    __param(1, (0, mongoose_1.InjectModel)(message_schema_1.Message.name)),
    __param(2, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(3, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(4, (0, common_1.Optional)()),
    __param(5, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, typeof (_d = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _d : Object, host_plans_service_1.HostPlansService,
        core_1.ModuleRef])
], ChatService);
//# sourceMappingURL=chat.service.js.map