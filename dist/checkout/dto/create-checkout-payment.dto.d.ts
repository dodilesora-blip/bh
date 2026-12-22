import type { CheckoutMethod, CheckoutPurpose, MomoOperator } from '../schemas/checkout-payment.schema';
export declare class CreateCheckoutPaymentDto {
    purpose?: CheckoutPurpose;
    hallBookingId?: string;
    hallPart?: 'deposit' | 'balance' | 'caution';
    cycleId?: string;
    orderId?: string;
    changeId?: string;
    bookingId?: string;
    planName?: string;
    billingCycle?: 'monthly' | 'quarterly' | 'yearly';
    propertyId?: string;
    boostType?: string;
    duration?: number;
    method: CheckoutMethod;
    operator?: MomoOperator;
    phone?: string;
    returnUrl?: string;
}
export declare class CheckoutQuoteQueryDto {
    purpose: 'subscription' | 'boost' | 'date_change' | 'essentials' | 'rent' | 'hall';
    hallBookingId?: string;
    hallPart?: 'deposit' | 'balance' | 'caution';
    cycleId?: string;
    orderId?: string;
    changeId?: string;
    planName?: string;
    billingCycle?: 'monthly' | 'quarterly' | 'yearly';
    propertyId?: string;
    boostType?: string;
    duration?: number;
}
export declare class StorePurchaseDto {
    platform: 'ios' | 'android';
    productId: string;
    transactionId?: string;
    purchaseToken?: string;
    propertyId?: string;
}
