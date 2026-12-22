import { FastifyRequest } from 'fastify';
import { User } from '../users/schemas/user.schema';
import { type HallSlot } from '../properties/event-hall';
import { HallBookingsService } from './hall-bookings.service';
declare class RequestHallDto {
    propertyId: string;
    date: string;
    slot: HallSlot;
    guests: number;
    eventType?: string;
    extras?: string[];
    message?: string;
}
declare class ReasonDto {
    reason?: string;
}
declare class SettleCautionDto {
    keep?: number;
    reason?: string;
    note?: string;
}
export declare class HallBookingsController {
    private readonly halls;
    constructor(halls: HallBookingsService);
    taken(propertyId: string, from?: string, days?: string): Promise<{
        date: string;
        slot: HallSlot;
    }[]>;
    request(dto: RequestHallDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./hall-booking.schema").HallBooking>;
    cautions(state?: string): Promise<any[]>;
    settleCaution(id: string, dto: SettleCautionDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./hall-booking.schema").HallBooking>;
    mine(req: FastifyRequest & {
        user: User;
    }): Promise<(import("mongoose").FlattenMaps<import("./hall-booking.schema").HallBookingDocument> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    })[]>;
    hosting(req: FastifyRequest & {
        user: User;
    }): Promise<(import("mongoose").FlattenMaps<import("./hall-booking.schema").HallBookingDocument> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    })[]>;
    findOne(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<(import("mongoose").FlattenMaps<import("./hall-booking.schema").HallBookingDocument> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    accept(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<any>;
    decline(id: string, dto: ReasonDto, req: FastifyRequest & {
        user: User;
    }): Promise<(import("mongoose").FlattenMaps<import("./hall-booking.schema").HallBookingDocument> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    cancel(id: string, dto: ReasonDto, req: FastifyRequest & {
        user: User;
    }): Promise<(import("mongoose").FlattenMaps<import("./hall-booking.schema").HallBookingDocument> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
}
export {};
