import { Document, Types } from 'mongoose';
export type ConversationDocument = Conversation & Document;
export interface ParticipantInfo {
    userId: Types.ObjectId;
    unreadCount: number;
    lastReadAt?: Date;
    mutedUntil?: Date;
    joinedAt: Date;
    clearedAt?: Date;
}
export interface LastMessage {
    content: string;
    senderId: Types.ObjectId;
    createdAt: Date;
    type: string;
}
export declare class Conversation {
    _id: Types.ObjectId;
    participants: ParticipantInfo[];
    propertyId?: Types.ObjectId;
    lastMessage?: LastMessage;
    messagesCount: number;
    typingUsers: Map<string, boolean>;
    onlineStatus: Map<string, string>;
    isArchived: boolean;
    archivedAt?: Date;
    archivedBy: Types.ObjectId[];
    isBlocked: boolean;
    blockedBy?: Types.ObjectId;
    blockedAt?: Date;
    metadata?: Record<string, any>;
    isSupport: boolean;
    createdAt: Date;
    updatedAt: Date;
}
export declare const ConversationSchema: mongoose.Schema<TClass>;
