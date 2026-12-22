import { Document, Types } from 'mongoose';
import type { BookingPriceBreakdown } from '../../bookings/schema/booking.schema';
export type BookingDateChangeDocument = BookingDateChange & Document;
export declare enum DateChangeStatus {
    PENDING = "pending",
    AWAITING_PAYMENT = "awaiting_payment",
    APPLYING = "applying",
    APPLIED = "applied",
    DECLINED = "declined",
    CANCELLED = "cancelled",
    EXPIRED = "expired"
}
export declare class BookingDateChange {
    bookingId: Types.ObjectId;
    guestId: Types.ObjectId;
    hostId: Types.ObjectId;
    previousCheckIn: Date;
    previousCheckOut: Date;
    previousTotal: number;
    checkIn: Date;
    checkOut: Date;
    nights: number;
    priceBreakdown: BookingPriceBreakdown;
    amountDue: number;
    refundAmount: number;
    guestNote?: string;
    declineReason?: string;
    status: DateChangeStatus;
    active: boolean;
    expiresAt: Date;
    appliedAt?: Date;
    holdAdded: boolean;
    stuckAlertedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const BookingDateChangeSchema: import("mongoose").Schema<BookingDateChange, import("mongoose").Model<BookingDateChange, any, any, any, Document<unknown, any, BookingDateChange, any, {}> & BookingDateChange & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, BookingDateChange, Document<unknown, {}, import("mongoose").FlatRecord<BookingDateChange>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<BookingDateChange> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
