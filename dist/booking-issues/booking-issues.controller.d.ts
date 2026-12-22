import { BookingIssuesService } from './booking-issues.service';
import { IssueCategory, IssueOutcome } from './schemas/booking-issue.schema';
declare class ReportIssueDto {
    bookingId: string;
    category: IssueCategory;
    description: string;
    photos?: string[];
}
declare class RespondDto {
    message: string;
}
declare class ResolveIssueDto {
    outcome: IssueOutcome;
    amount?: number;
    note: string;
}
export declare class BookingIssuesController {
    private readonly issues;
    constructor(issues: BookingIssuesService);
    uploadPhoto(req: any): Promise<{
        url: any;
    }>;
    report(dto: ReportIssueDto, req: any): Promise<import("./schemas/booking-issue.schema").BookingIssue>;
    forBooking(bookingId: string, req: any): Promise<{
        issue: (import("mongoose").FlattenMaps<import("./schemas/booking-issue.schema").BookingIssueDocument> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        }) | null;
        canReport: boolean;
        reportOpensAt: Date | null;
        reportClosesAt: Date | null;
    }>;
    respond(id: string, dto: RespondDto, req: any): Promise<import("./schemas/booking-issue.schema").BookingIssue>;
    adminList(state?: string): Promise<{
        items: (import("mongoose").FlattenMaps<import("./schemas/booking-issue.schema").BookingIssueDocument> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        })[];
        openCount: number;
    }>;
    resolve(id: string, dto: ResolveIssueDto, req: any): Promise<import("./schemas/booking-issue.schema").BookingIssue>;
}
export {};
