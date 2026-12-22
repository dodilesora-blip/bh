"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pushDates = pushDates;
exports.cleanTitle = cleanTitle;
exports.shortBody = shortBody;
exports.channelFor = channelFor;
exports.threadFor = threadFor;
const MONTHS = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
};
function parts(d) {
    const date = d instanceof Date ? d : /^\d{4}-\d{2}-\d{2}/.test(String(d)) ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`) : new Date(String(d));
    if (isNaN(date.getTime()))
        return null;
    return { day: date.getUTCDate(), month: date.getUTCMonth(), year: date.getUTCFullYear() };
}
function pushDates(from, to, lang, now = new Date()) {
    const a = parts(from);
    const b = parts(to);
    if (!a || !b)
        return [from, to].filter(Boolean).map(String).join(' → ');
    const m = MONTHS[lang];
    const year = b.year !== now.getUTCFullYear() ? ` ${b.year}` : '';
    if (a.month === b.month && a.year === b.year)
        return `${a.day} → ${b.day} ${m[b.month]}${year}`;
    return `${a.day} ${m[a.month]} → ${b.day} ${m[b.month]}${year}`;
}
function cleanTitle(title) {
    return String(title ?? '')
        .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+([!?.,:])/g, '$1')
        .trim();
}
function shortBody(body, max = 150) {
    const s = String(body ?? '').replace(/\s+/g, ' ').trim();
    if (s.length <= max)
        return s;
    const cut = s.slice(0, max);
    const space = cut.lastIndexOf(' ');
    return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.-]+$/, '')}…`;
}
const BOOKING_TYPES = new Set([
    'booking_request', 'booking_confirmed', 'booking_rejected', 'booking_cancelled', 'booking_reminder', 'booking_completed',
    'booking_issue', 'booking_date_change', 'review_request', 'review_received', 'review_published', 'review_response', 'viewing', 'hall_booking',
]);
const PAYMENT_TYPES = new Set(['payment_received', 'refund_processed', 'payout_released']);
const MESSAGE_TYPES = new Set(['message', 'new_message', 'inquiry']);
function channelFor(type) {
    const t = String(type ?? '');
    if (MESSAGE_TYPES.has(t))
        return 'messages';
    if (PAYMENT_TYPES.has(t))
        return 'payments';
    if (BOOKING_TYPES.has(t) || t.startsWith('booking') || t.startsWith('hall'))
        return 'bookings';
    return 'updates';
}
function threadFor(data) {
    const m = data?.metadata ?? {};
    const conv = data?.conversationId ?? m.conversationId;
    if (conv)
        return `chat:${String(conv)}`;
    const booking = m.bookingId ?? m.hallBookingId ?? data?.bookingId;
    if (booking)
        return `booking:${String(booking)}`;
    return undefined;
}
//# sourceMappingURL=push-copy.js.map