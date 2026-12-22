"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RETRY_WINDOW_MINUTES = exports.INSTANT_HOLD_MINUTES = void 0;
exports.calendarHoldFilter = calendarHoldFilter;
const booking_schema_1 = require("./schema/booking.schema");
function calendarHoldFilter(now = new Date()) {
    const deadlineOpen = [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }];
    return {
        $or: [
            { paymentStatus: booking_schema_1.PaymentStatus.PAID },
            { status: { $in: [booking_schema_1.BookingStatus.CONFIRMED, booking_schema_1.BookingStatus.COMPLETED] }, $or: deadlineOpen },
            { status: booking_schema_1.BookingStatus.PENDING, isInstantBook: true, holdReleasedAt: null, expiresAt: { $gt: now } },
        ],
    };
}
exports.INSTANT_HOLD_MINUTES = 30;
exports.RETRY_WINDOW_MINUTES = 60;
//# sourceMappingURL=calendar-hold.js.map