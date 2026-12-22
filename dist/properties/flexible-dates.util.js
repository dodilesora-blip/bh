"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FLEX_DAY_OPTIONS = void 0;
exports.parseFlexDays = parseFlexDays;
exports.stayWindows = stayWindows;
exports.firstOpenWindow = firstOpenWindow;
exports.bookedIdsPerWindow = bookedIdsPerWindow;
exports.FLEX_DAY_OPTIONS = [1, 2, 3, 7];
const DAY_MS = 86_400_000;
function parseFlexDays(raw) {
    const days = Number(raw);
    return exports.FLEX_DAY_OPTIONS.includes(days) ? days : 0;
}
function stayWindows(checkIn, checkOut, flexDays, now = new Date()) {
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const shifts = [0];
    for (let d = 1; d <= flexDays; d++)
        shifts.push(d, -d);
    return shifts
        .map((shift) => ({
        checkIn: new Date(checkIn.getTime() + shift * DAY_MS),
        checkOut: new Date(checkOut.getTime() + shift * DAY_MS),
    }))
        .filter((window, index) => index === 0 || window.checkIn.getTime() >= today);
}
const overlaps = (window, from, to) => new Date(from) < window.checkOut && new Date(to) > window.checkIn;
function firstOpenWindow(windows, bookings, blocks) {
    return windows.find((window) => !bookings.some((b) => overlaps(window, b.checkIn, b.checkOut))
        && !blocks.some((b) => overlaps(window, b.from, b.to))) ?? null;
}
function bookedIdsPerWindow(windows, bookings) {
    return windows.map((window) => bookings.filter((b) => overlaps(window, b.checkIn, b.checkOut)).map((b) => b.propertyId));
}
//# sourceMappingURL=flexible-dates.util.js.map