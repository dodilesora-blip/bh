import { WalletService } from '../payments/services/wallet.service';
import { Model, Types } from 'mongoose';
import { ModuleRef } from '@nestjs/core';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { User } from '../users/schemas/user.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { type HallSlot } from '../properties/event-hall';
import { HallBooking, HallBookingDocument, HallPayPart } from './hall-booking.schema';
export interface RequestHallInput {
    propertyId: string;
    date: string;
    slot: HallSlot;
    guests: number;
    eventType?: string;
    extras?: string[];
    message?: string;
}
export declare const HALL_PLATFORM_FEE_RATE = 0.1;
export declare class HallBookingsService {
    private readonly bookings;
    private readonly properties;
    private readonly notifications?;
    private readonly wallet?;
    private readonly moduleRef?;
    private readonly logger;
    constructor(bookings: Model<HallBookingDocument>, properties: Model<PropertyDocument>, notifications?: NotificationsService | undefined, wallet?: WalletService | undefined, moduleRef?: ModuleRef | undefined);
    payable(bookingId: string, part: HallPayPart, userId: string): Promise<{
        amount: number;
        label: string;
        propertyTitle: string;
    }>;
    markPaid(bookingId: string, part: HallPayPart, info: {
        amount: number;
        checkoutPaymentId: string;
        method?: string;
        providerReference?: string;
        paidAt?: Date;
    }): Promise<'activated' | 'already_done' | 'not_possible'>;
    releasePastEvents(): Promise<number>;
    adminCautions(state?: 'open' | 'done', limit?: number): Promise<any[]>;
    settleCaution(id: string, admin: any, input: {
        keep?: number;
        reason?: string;
        note?: string;
    }): Promise<HallBooking>;
    taken(propertyId: string, from?: string, days?: number): Promise<{
        date: string;
        slot: HallSlot;
    }[]>;
    request(input: RequestHallInput, user: User): Promise<HallBooking>;
    mine(user: User): Promise<(import("mongoose").FlattenMaps<HallBookingDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    })[]>;
    hosting(user: User): Promise<(import("mongoose").FlattenMaps<HallBookingDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    })[]>;
    findOne(id: string, user: User): Promise<(import("mongoose").FlattenMaps<HallBookingDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    accept(id: string, user: User): Promise<any>;
    decline(id: string, reason: string | undefined, user: User): Promise<(import("mongoose").FlattenMaps<HallBookingDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    cancel(id: string, reason: string | undefined, user: User): Promise<(import("mongoose").FlattenMaps<HallBookingDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }) | null>;
    private load;
    private assertHost;
    private assertParty;
    private assertFree;
    private tell;
}
