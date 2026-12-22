import { Model } from 'mongoose';
import { BookingDocument } from '../bookings/schema/booking.schema';
import { TransactionDocument } from '../payments/schemas/transaction.schema';
import { PaymentsService } from '../payments/services/payments.service';
import { BookingsService } from '../bookings/bookings.service';
import { UserDocument } from '../users/schemas/user.schema';
import type { CheckoutPaymentDocument } from './schemas/checkout-payment.schema';
export interface PayableBooking {
    id: string;
    amount: number;
    customerName?: string;
    customerPhone?: string;
    expiresAt?: Date;
}
export type FulfilmentResult = 'confirmed' | 'already_paid_same' | 'already_paid_other' | 'not_payable' | 'amount_changed';
export declare class BookingPaymentGateway {
    private readonly bookings;
    private readonly transactions;
    private readonly users;
    private readonly paymentsService;
    private readonly bookingsService?;
    private readonly logger;
    constructor(bookings: Model<BookingDocument>, transactions: Model<TransactionDocument>, users: Model<UserDocument>, paymentsService: PaymentsService, bookingsService?: BookingsService | undefined);
    holdForPayment(bookingId: string): Promise<void>;
    releaseHold(bookingId: string): Promise<void>;
    getPayableBooking(bookingId: string, userId: string): Promise<PayableBooking>;
    markPaid(payment: CheckoutPaymentDocument): Promise<FulfilmentResult>;
}
