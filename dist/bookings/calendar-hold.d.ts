import { BookingStatus, PaymentStatus } from './schema/booking.schema';
export declare function calendarHoldFilter(now?: Date): {
    $or: ({
        paymentStatus: PaymentStatus;
        status?: undefined;
        $or?: undefined;
        isInstantBook?: undefined;
        holdReleasedAt?: undefined;
        expiresAt?: undefined;
    } | {
        status: {
            $in: BookingStatus[];
        };
        $or: ({
            expiresAt: {
                $exists: boolean;
                $gt?: undefined;
            };
        } | {
            expiresAt: null;
        } | {
            expiresAt: {
                $gt: Date;
                $exists?: undefined;
            };
        })[];
        paymentStatus?: undefined;
        isInstantBook?: undefined;
        holdReleasedAt?: undefined;
        expiresAt?: undefined;
    } | {
        status: BookingStatus;
        isInstantBook: boolean;
        holdReleasedAt: null;
        expiresAt: {
            $gt: Date;
        };
        paymentStatus?: undefined;
        $or?: undefined;
    })[];
};
export declare const INSTANT_HOLD_MINUTES = 30;
export declare const RETRY_WINDOW_MINUTES = 60;
