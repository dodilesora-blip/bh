import { ReportsService } from './reports.service';
import { CreateReportDto, CreateUserReportDto } from './dto/create-report.dto';
import { UpdateReportStatusDto } from './dto/update-report-status.dto';
import { SendWarningDto } from './dto/send-warning.dto';
declare class HideListingDto {
    reason: string;
}
export declare class ReportsController {
    private readonly reportsService;
    constructor(reportsService: ReportsService);
    create(propertyId: string, createReportDto: CreateReportDto, req: any): Promise<import("./schemas/report.schema").Report>;
    createForUser(userId: string, dto: CreateUserReportDto, req: any): Promise<{
        message: string;
    }>;
    findAll(query: any): Promise<{
        data: any[];
        total: number;
        openCount: number;
        page: number;
        limit: number;
    }>;
    getStats(): Promise<any>;
    findOne(id: string): Promise<import("./schemas/report.schema").Report>;
    updateStatus(id: string, updateReportStatusDto: UpdateReportStatusDto): Promise<import("./schemas/report.schema").Report>;
    remove(id: string): Promise<void>;
    deleteReportedProperty(id: string, req: any): Promise<{
        message: string;
    }>;
    hideListing(id: string, dto: HideListingDto, req: any): Promise<{
        message: string;
    }>;
    suspendUser(id: string, dto: HideListingDto, req: any): Promise<{
        message: string;
    }>;
    warnOwner(id: string, sendWarningDto: SendWarningDto, req: any): Promise<{
        message: string;
    }>;
}
export {};
