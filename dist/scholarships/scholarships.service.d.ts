import { Model } from 'mongoose';
import { SavedScholarshipDocument, ScholarshipDocument } from './schemas/scholarship.schema';
import { CreateScholarshipDto, ScholarshipQueryDto, UpdateScholarshipDto } from './dto/scholarship.dto';
import { NotificationsService } from '../notifications/notifications.service';
export declare class ScholarshipsService {
    private scholarshipModel;
    private savedModel;
    private profileModel;
    private notifications;
    private readonly logger;
    constructor(scholarshipModel: Model<ScholarshipDocument>, savedModel: Model<SavedScholarshipDocument>, profileModel: Model<any>, notifications: NotificationsService);
    list(userId: string, q: ScholarshipQueryDto): Promise<{
        items: any;
        total: any;
        page: number;
        limit: number;
    }>;
    summary(userId: string): Promise<{
        open: any;
        closingSoon: any;
        next: any;
    }>;
    detail(userId: string, id: string): Promise<{
        _id: string;
        title: any;
        provider: any;
        providerType: any;
        description: any;
        levels: any;
        fields: any;
        destinationCountry: any;
        destinationCity: any;
        eligibleNationalities: any;
        coverage: any;
        deadline: string | null;
        daysLeft: number | null;
        language: any;
        requirements: any;
        documents: any;
        applyUrl: any;
        sourceUrl: any;
        lastCheckedAt: any;
        createdAt: any;
        isPublished: boolean;
        saved: boolean;
    }>;
    save(userId: string, id: string): Promise<{
        saved: boolean;
    }>;
    unsave(userId: string, id: string): Promise<{
        saved: boolean;
    }>;
    saved(userId: string): Promise<any>;
    adminList(q: {
        q?: string;
        status?: 'published' | 'draft' | 'expired';
    }): Promise<any>;
    create(adminId: string, dto: CreateScholarshipDto): Promise<{
        _id: string;
        title: any;
        provider: any;
        providerType: any;
        description: any;
        levels: any;
        fields: any;
        destinationCountry: any;
        destinationCity: any;
        eligibleNationalities: any;
        coverage: any;
        deadline: string | null;
        daysLeft: number | null;
        language: any;
        requirements: any;
        documents: any;
        applyUrl: any;
        sourceUrl: any;
        lastCheckedAt: any;
        createdAt: any;
        isPublished: boolean;
        saved: boolean;
    }>;
    update(id: string, dto: UpdateScholarshipDto): Promise<{
        _id: string;
        title: any;
        provider: any;
        providerType: any;
        description: any;
        levels: any;
        fields: any;
        destinationCountry: any;
        destinationCity: any;
        eligibleNationalities: any;
        coverage: any;
        deadline: string | null;
        daysLeft: number | null;
        language: any;
        requirements: any;
        documents: any;
        applyUrl: any;
        sourceUrl: any;
        lastCheckedAt: any;
        createdAt: any;
        isPublished: boolean;
        saved: boolean;
    }>;
    remove(id: string): Promise<{
        deleted: boolean;
    }>;
    sendDeadlineReminders(): Promise<void>;
    private remindAt;
    private findPublished;
    private byDeadline;
    private clean;
    private view;
}
