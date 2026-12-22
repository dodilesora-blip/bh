import { Document, Types } from 'mongoose';
import { type HallSlot } from '../properties/event-hall';
import type { HallPrice } from './hall-pricing';
export type HallBookingDocument = HallBooking & Document;
export declare enum HallBookingStatus {
    REQUESTED = "requested",
    ACCEPTED = "accepted",
    DECLINED = "declined",
    CANCELLED = "cancelled",
    COMPLETED = "completed"
}
export declare const HALL_PAY_PARTS: readonly ["deposit", "balance", "caution"];
export type HallPayPart = (typeof HALL_PAY_PARTS)[number];
export interface HallPartPaid {
    amount: number;
    paidAt: Date;
    checkoutPaymentId: string;
    method?: string;
    providerReference?: string;
    hostShare?: number;
    platformFee?: number;
}
export declare const CAUTION_STATES: readonly ["none", "held", "settling", "refunded", "kept", "partly_kept"];
export type CautionState = (typeof CAUTION_STATES)[number];
export interface CautionSettlement {
    refunded: number;
    kept: number;
    reason?: string;
    note?: string;
    via?: 'camerpay' | 'wallet';
    at: Date;
    by: string;
    byName?: string;
    error?: string;
}
export declare const HOLDING_STATUSES: HallBookingStatus[];
export declare class HallBooking {
    propertyId: Types.ObjectId;
    guestId: Types.ObjectId;
    hostId: Types.ObjectId;
    date: string;
    slot: HallSlot;
    guests: number;
    eventType: string;
    extras: {
        name: string;
        price: number;
    }[];
    message: string;
    price: HallPrice;
    status: HallBookingStatus;
    declineReason?: string;
    cancelReason?: string;
    cancelledBy?: 'guest' | 'host';
    answeredAt?: Date;
    payments: Partial<Record<HallPayPart, HallPartPaid>>;
    hostHeld: number;
    payoutReleasedAt?: Date;
    cautionState: CautionState;
    cautionSettlement?: CautionSettlement;
}
export declare const HallBookingSchema: import("mongoose").Schema<HallBooking, import("mongoose").Model<HallBooking, any, any, any, Document<unknown, any, HallBooking, any, {}> & HallBooking & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, HallBooking, Document<unknown, {}, import("mongoose").FlatRecord<HallBooking>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<HallBooking> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
