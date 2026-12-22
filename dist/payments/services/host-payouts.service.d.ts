import { HostPlansService } from '../../host-plans/host-plans.service';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { BookingDocument } from '../../bookings/schema/booking.schema';
import { NotificationsService } from '../../notifications/notifications.service';
import { WalletService } from './wallet.service';
export declare const checkInTimeOf: (property: any) => string | undefined;
export declare function payoutReleaseAt(checkIn: Date, checkInTime: string | undefined, holdHours: number): Date;
export declare class HostPayoutsService {
    private readonly bookingModel;
    private readonly walletService;
    private readonly notificationsService;
    private readonly hostPlans?;
    private readonly logger;
    private readonly holdHours;
    private running;
    constructor(bookingModel: Model<BookingDocument>, walletService: WalletService, notificationsService: NotificationsService, config: ConfigService, hostPlans?: HostPlansService | undefined);
    hold(params: {
        bookingId: string;
        hostId: string;
        amount: number;
        checkIn: Date;
        checkInTime?: string;
    }): Promise<Date | null>;
    addToHold(params: {
        bookingId: string;
        hostId: string;
        amount: number;
        checkIn: Date;
        checkInTime?: string;
    }): Promise<void>;
    private holdFor;
    reschedule(bookingId: string, checkIn: Date, checkInTime?: string): Promise<void>;
    freeze(bookingId: string): Promise<boolean>;
    unfreeze(bookingId: string): Promise<void>;
    reduceHold(bookingId: string, hostPortion: number, fullRefund: boolean): Promise<boolean>;
    settleNow(bookingId: string): Promise<void>;
    release(bookingId: string): Promise<boolean>;
    releaseDue(batchSize?: number): Promise<number>;
    runReleaseJob(): Promise<void>;
    listHeld(hostId: string): Promise<{
        bookingId: string;
        propertyTitle: any;
        checkIn: any;
        checkOut: any;
        amount: any;
        currency: any;
        status: any;
        releaseAt: any;
    }[]>;
}
