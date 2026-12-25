import { NotificationsService } from './notifications.service';
import { QueryNotificationDto } from './dto/query-notification.dto';
import { BroadcastService } from './broadcast.service';
import { AdminAudienceDto, AdminSendNotificationDto } from './dto/admin-send-notification.dto';
export declare class NotificationsController {
    private readonly notificationsService;
    private readonly broadcasts;
    constructor(notificationsService: NotificationsService, broadcasts: BroadcastService);
    getNotifications(req: any, query: QueryNotificationDto): Promise<{
        notifications: import("./schemas/notification.schema").Notification[];
        unreadCount: number;
        total: number;
    }>;
    getUnreadCount(req: any): Promise<{
        count: number;
    }>;
    markAllAsRead(req: any): Promise<{
        modifiedCount: number;
    }>;
    markAsRead(req: any, notificationId: string): Promise<import("./schemas/notification.schema").Notification>;
    triggerTestNotification(req: any): Promise<any>;
    deleteAllRead(req: any): Promise<{
        deletedCount: number;
    }>;
    deleteAll(req: any): Promise<{
        deletedCount: number;
    }>;
    deleteNotification(req: any, notificationId: string): Promise<void>;
    adminSendNotification(req: any, dto: AdminSendNotificationDto): Promise<{
        already?: boolean | undefined;
        id: string;
        title: any;
        message: any;
        link: any;
        target: any;
        role: any;
        channel: any;
        status: any;
        stage: any;
        why: any;
        resumeAt: any;
        people: any;
        phones: any;
        phonesSent: any;
        phonesFailed: any;
        phonesGone: any;
        phoneWhy: any;
        emails: any;
        emailsSent: any;
        emailsFailed: any;
        createdAt: any;
        endedAt: any;
        sent: any;
    }>;
    adminAudience(dto: AdminAudienceDto): Promise<{
        people: number;
        phones: number;
        emails: number;
    }>;
    adminSends(): Promise<any>;
    adminSend(id: string): Promise<{
        already?: boolean | undefined;
        id: string;
        title: any;
        message: any;
        link: any;
        target: any;
        role: any;
        channel: any;
        status: any;
        stage: any;
        why: any;
        resumeAt: any;
        people: any;
        phones: any;
        phonesSent: any;
        phonesFailed: any;
        phonesGone: any;
        phoneWhy: any;
        emails: any;
        emailsSent: any;
        emailsFailed: any;
        createdAt: any;
        endedAt: any;
        sent: any;
    }>;
    adminStop(id: string): Promise<{
        already?: boolean | undefined;
        id: string;
        title: any;
        message: any;
        link: any;
        target: any;
        role: any;
        channel: any;
        status: any;
        stage: any;
        why: any;
        resumeAt: any;
        people: any;
        phones: any;
        phonesSent: any;
        phonesFailed: any;
        phonesGone: any;
        phoneWhy: any;
        emails: any;
        emailsSent: any;
        emailsFailed: any;
        createdAt: any;
        endedAt: any;
        sent: any;
    }>;
    adminGetStats(): Promise<{
        totalUsers: number;
        totalConnections: number;
        connectedUsers: {
            userId: string;
            connections: number;
        }[];
        timestamp: string;
    }>;
}
