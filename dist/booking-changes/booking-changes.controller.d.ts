import { BookingChangesService } from './booking-changes.service';
declare class PreviewChangeDto {
    bookingId: string;
    checkIn: string;
    checkOut: string;
}
declare class RequestChangeDto extends PreviewChangeDto {
    note?: string;
}
declare class DeclineChangeDto {
    reason?: string;
}
export declare class BookingChangesController {
    private readonly changes;
    constructor(changes: BookingChangesService);
    preview(dto: PreviewChangeDto, req: any): Promise<{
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
    request(dto: RequestChangeDto, req: any): Promise<import("./schemas/booking-date-change.schema").BookingDateChange>;
    forBooking(bookingId: string, req: any): Promise<{
        change: (import("mongoose").FlattenMaps<import("./schemas/booking-date-change.schema").BookingDateChangeDocument> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        }) | null;
        canRequest: boolean;
    }>;
    accept(id: string, req: any): Promise<import("./schemas/booking-date-change.schema").BookingDateChange>;
    decline(id: string, dto: DeclineChangeDto, req: any): Promise<import("./schemas/booking-date-change.schema").BookingDateChange>;
    cancel(id: string, req: any): Promise<import("./schemas/booking-date-change.schema").BookingDateChange>;
}
export {};
