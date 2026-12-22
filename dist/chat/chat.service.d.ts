import { OnModuleInit } from '@nestjs/common';
import { HostPlansService } from '../host-plans/host-plans.service';
import { ModuleRef } from '@nestjs/core';
import { Model, Types } from 'mongoose';
import { Conversation, ConversationDocument } from './schemas/conversation.schema';
import { Message, MessageAttachment, MessageDocument, MessageStatus } from './schemas/message.schema';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { UserDocument } from '../users/schemas/user.schema';
import { CreateConversationDto, SendMessageDto, GetMessagesQueryDto, GetConversationsQueryDto, EditMessageDto } from './dto/chat.dto';
export declare class ChatService implements OnModuleInit {
    private conversationModel;
    private messageModel;
    private propertyModel;
    private userModel;
    private readonly hostPlans?;
    private readonly moduleRef?;
    private readonly logger;
    constructor(conversationModel: Model<ConversationDocument>, messageModel: Model<MessageDocument>, propertyModel: Model<PropertyDocument>, userModel: Model<UserDocument>, hostPlans?: HostPlansService | undefined, moduleRef?: ModuleRef | undefined);
    onModuleInit(): Promise<void>;
    private supportAccountId;
    supportAccount(): Promise<string | null>;
    assertSupportConversation(conversationId: string): Promise<void>;
    clearUnread(conversationId: string, userId: string): Promise<void>;
    createSupportConversation(userId: string): Promise<Conversation>;
    createConversation(userId: string, dto: CreateConversationDto): Promise<Conversation>;
    assertCanContact(fromId: string, toId: string): Promise<void>;
    blockUser(userId: string, otherId: string): Promise<{
        blocked: boolean;
    }>;
    unblockUser(userId: string, otherId: string): Promise<{
        blocked: boolean;
    }>;
    blockedUsers(userId: string): Promise<{
        _id: string;
        name: string;
        profilePicture?: string;
    }[]>;
    hasBlocked(userId: string, otherId: string): Promise<boolean>;
    private findExistingConversation;
    getConversations(userId: string, query: GetConversationsQueryDto): Promise<{
        conversations: any[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    getConversation(conversationId: string, userId: string): Promise<Conversation>;
    sendMessage(userId: string, dto: SendMessageDto & {
        attachments?: MessageAttachment[];
    }): Promise<Message>;
    private havePaidBooking;
    private noteOffPlatform;
    getMessages(conversationId: string, userId: string, query: GetMessagesQueryDto): Promise<{
        messages: (import("mongoose").FlattenMaps<MessageDocument> & Required<{
            _id: Types.ObjectId;
        }> & {
            __v: number;
        })[];
        total: number;
        page: number;
        totalPages: number;
        hasMore: boolean;
    }>;
    markMessagesAsRead(conversationId: string, userId: string, messageIds: string[]): Promise<void>;
    updateMessageStatus(messageId: string, status: MessageStatus): Promise<void>;
    editMessage(messageId: string, userId: string, dto: EditMessageDto): Promise<Message>;
    deleteMessage(messageId: string, userId: string): Promise<string>;
    participantIds(conversationId: string): Promise<string[]>;
    archiveConversation(conversationId: string, userId: string, archive: boolean): Promise<Conversation>;
    deleteConversation(conversationId: string, userId: string): Promise<void>;
    getUnreadCount(userId: string): Promise<number>;
    updateTypingIndicator(conversationId: string, userId: string, isTyping: boolean): Promise<void>;
    updateOnlineStatus(userId: string, status: 'online' | 'offline' | 'away'): Promise<void>;
}
