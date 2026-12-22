import { Model } from 'mongoose';
import { Report, ReportDocument } from './schemas/report.schema';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { ConversationDocument } from '../chat/schemas/conversation.schema';
import { MessageDocument } from '../chat/schemas/message.schema';
import { CreateReportDto, CreateUserReportDto } from './dto/create-report.dto';
import { UpdateReportStatusDto } from './dto/update-report-status.dto';
import { SendWarningDto } from './dto/send-warning.dto';
import { EmailService } from '../email/email.service';
import { NotificationsService } from '../notifications/notifications.service';
export declare class ReportsService {
    private readonly reportModel;
    private readonly propertyModel;
    private readonly userModel;
    private readonly emailService;
    private readonly notificationsService;
    private readonly conversationModel;
    private readonly messageModel;
    private readonly logger;
    constructor(reportModel: Model<ReportDocument>, propertyModel: Model<PropertyDocument>, userModel: Model<UserDocument>, emailService: EmailService, notificationsService: NotificationsService, conversationModel: Model<ConversationDocument>, messageModel: Model<MessageDocument>);
    create(createReportDto: CreateReportDto, reporterId: string, propertyId: string): Promise<Report>;
    createForUser(dto: CreateUserReportDto, reporterId: string, userId: string): Promise<{
        message: string;
    }>;
    private evidenceFrom;
    suspendUser(reportId: string, reason: string, admin: User): Promise<{
        message: string;
    }>;
    private warnUser;
    findAll(query: any): Promise<{
        data: any[];
        total: number;
        openCount: number;
        page: number;
        limit: number;
    }>;
    findOne(id: string): Promise<Report>;
    updateStatus(id: string, updateDto: UpdateReportStatusDto): Promise<Report>;
    private notifyReporters;
    remove(id: string): Promise<void>;
    getStats(): Promise<any>;
    deleteReportedProperty(reportId: string, admin: User): Promise<{
        message: string;
    }>;
    hideListing(reportId: string, reason: string, admin: User): Promise<{
        message: string;
    }>;
    warnOwner(reportId: string, dto: SendWarningDto, admin: User): Promise<{
        message: string;
    }>;
}
