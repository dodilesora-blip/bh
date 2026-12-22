import { Model } from 'mongoose';
import { BookingDocument } from '../bookings/schema/booking.schema';
import { BookingsService } from '../bookings/bookings.service';
import { NotificationsService } from '../notifications/notifications.service';
import { HostPayoutsService } from '../payments/services/host-payouts.service';
import { CoHostsService } from '../co-hosts/co-hosts.service';
import { PaymentsService } from '../payments/services/payments.service';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { BookingDateChange, BookingDateChangeDocument } from './schemas/booking-date-change.schema';
type Actor = {
    _id?: any;
    id?: any;
    role?: string;
};
export interface DateChangePayment {
    amount: number;
    providerReference?: string;
    merchantInvoiceId: string;
    paymentMethod: string;
    paidAt?: Date;
    checkoutPaymentId: string;
}
export declare class BookingChangesService {
    private readonly changeModel;
    private readonly bookingModel;
    private readonly propertyModel;
    private readonly bookings;
    private readonly payments;
    private readonly payouts;
    private readonly notifications;
    private readonly coHosts;
    private readonly logger;
    private running;
    constructor(changeModel: Model<BookingDateChangeDocument>, bookingModel: Model<BookingDocument>, propertyModel: Model<PropertyDocument>, bookings: BookingsService, payments: PaymentsService, payouts: HostPayoutsService, notifications: NotificationsService, coHosts: CoHostsService);
    preview(user: Actor, dto: {
        bookingId: string;
        checkIn: string;
        checkOut: string;
    }): Promise<{
        checkIn: Date;
        checkOut: Date;
        nights: number;
        priceBreakdown: import("../bookings/schema/booking.schema").BookingPriceBreakdown;
        currentTotal: number;
        newTotal: number;
        difference: number;
        amountDue: number;
        refundAmount: number;
    }>;
    request(user: Actor, dto: {
        bookingId: string;
        checkIn: string;
        checkOut: string;
        note?: string;
    }): Promise<BookingDateChange>;
    cancel(user: Actor, changeId: string): Promise<BookingDateChange>;
    forBooking(user: Actor, bookingId: string): Promise<{
        change: (import("mongoose").FlattenMaps<BookingDateChangeDocument> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        }) | null;
        canRequest: boolean;
    }>;
    accept(user: Actor, changeId: string): Promise<BookingDateChange>;
    decline(user: Actor, changeId: string, reason?: string): Promise<BookingDateChange>;
    payable(userId: string, changeId: string): Promise<{
        change: BookingDateChange;
        title: string;
    }>;
    applyPaid(changeId: string, payment: DateChangePayment): Promise<{
        ok: true;
        checkOut: Date;
    } | {
        ok: false;
        reason: string;
    }>;
    runJob(): Promise<void>;
    expireOverdue(batchSize?: number): Promise<number>;
    private alertStuck;
    private finish;
    private closeIfOpen;
    private isChangeable;
    private assertChangeable;
    private assertGuest;
    private assertHost;
    private parseDates;
    private findBooking;
    private findChange;
    private notify;
}
export {};
