import { Parts } from './email-kit';
type T = (en: string, fr: string) => string;
export type HostEmailKind = 'request' | 'booked' | 'cancelled' | 'arrival' | 'date_change' | 'issue' | 'payout';
export interface HostBooking {
    bookingId: string;
    propertyTitle: string;
    propertyCity?: string;
    propertyImage?: string;
    guestName: string;
    guestPhone?: string;
    checkIn: Date;
    checkOut: Date;
    nights: number;
    adults: number;
    children?: number;
    guestNote?: string;
    currency: string;
    total?: number;
    earnings?: number;
    checkInTime?: string;
    respondBy?: Date;
    instant?: boolean;
}
export interface HostEmailData extends Partial<HostBooking> {
    availableOn?: Date;
    refundAmount?: number;
    newCheckIn?: Date;
    newCheckOut?: Date;
    priceDifference?: number;
    category?: string;
    description?: string;
    payoutFrozen?: boolean;
    amount?: number;
}
export interface HostEmail {
    subject: string;
    preheader: string;
    text: string;
    parts: Parts;
}
export declare function hostEmail(kind: HostEmailKind, d: HostEmailData, ctx: {
    t: T;
    fr: boolean;
    name: string;
    links: {
        booking: string;
        bookings: string;
        earnings: string;
        calendar: string;
    };
}): HostEmail;
export {};
