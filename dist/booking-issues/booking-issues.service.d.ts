import { Model, Types } from 'mongoose';
import { Booking, BookingDocument } from '../bookings/schema/booking.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { HostPayoutsService } from '../payments/services/host-payouts.service';
import { CoHostsService } from '../co-hosts/co-hosts.service';
import { PaymentsService } from '../payments/services/payments.service';
import { BookingIssue, BookingIssueDocument, IssueCategory, IssueOutcome } from './schemas/booking-issue.schema';
export declare const REPORT_WINDOW_AFTER_CHECKOUT_MS: number;
export declare function reportWindow(booking: Pick<Booking, 'status' | 'paymentStatus' | 'checkIn' | 'checkOut'>, now?: number): {
    opensAt: Date;
    closesAt: Date;
    isOpen: boolean;
} | null;
type Actor = {
    _id?: any;
    id?: any;
    role?: string;
};
export declare class BookingIssuesService {
    private readonly issueModel;
    private readonly bookingModel;
    private readonly payments;
    private readonly payouts;
    private readonly notifications;
    private readonly coHosts;
    private readonly logger;
    constructor(issueModel: Model<BookingIssueDocument>, bookingModel: Model<BookingDocument>, payments: PaymentsService, payouts: HostPayoutsService, notifications: NotificationsService, coHosts: CoHostsService);
    report(user: Actor, dto: {
        bookingId: string;
        category: IssueCategory;
        description: string;
        photos?: string[];
    }): Promise<BookingIssue>;
    isOurPhoto(url: string): boolean;
    forBooking(user: Actor, bookingId: string): Promise<{
        issue: (import("mongoose").FlattenMaps<BookingIssueDocument> & Required<{
            _id: Types.ObjectId;
        }> & {
            __v: number;
        }) | null;
        canReport: boolean;
        reportOpensAt: Date | null;
        reportClosesAt: Date | null;
    }>;
    respond(user: Actor, issueId: string, message: string): Promise<BookingIssue>;
    adminList(state?: 'open' | 'resolved', limit?: number): Promise<{
        items: (import("mongoose").FlattenMaps<BookingIssueDocument> & Required<{
            _id: Types.ObjectId;
        }> & {
            __v: number;
        })[];
        openCount: number;
    }>;
    resolve(admin: Actor, issueId: string, dto: {
        outcome: IssueOutcome;
        amount?: number;
        note: string;
    }): Promise<BookingIssue>;
    private sendRefund;
    private findBooking;
    private findIssue;
    private notify;
}
export {};
