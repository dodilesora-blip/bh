"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isWeekend = exports.DEPOSIT_SHARE = void 0;
exports.weekdayOf = weekdayOf;
exports.priceHall = priceHall;
exports.slotsClash = slotsClash;
exports.todayInCameroon = todayInCameroon;
exports.addDays = addDays;
exports.DEPOSIT_SHARE = 0.3;
function weekdayOf(date) {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
const isWeekend = (date) => [5, 6, 0].includes(weekdayOf(date));
exports.isWeekend = isWeekend;
function priceHall(hall, date, slot, extraNames = []) {
    const base = hall.slots[slot]?.price ?? 0;
    const weekendExtra = (0, exports.isWeekend)(date) ? Math.round((base * (hall.weekendExtraPercent ?? 0)) / 100) : 0;
    const picked = [...new Set(extraNames.map((n) => n.trim()).filter(Boolean))];
    const extras = picked
        .map((name) => hall.extras.find((e) => e.name === name))
        .filter((e) => !!e);
    const unknownExtras = picked.filter((name) => !hall.extras.some((e) => e.name === name));
    const extrasTotal = extras.reduce((sum, e) => sum + e.price, 0);
    const total = base + weekendExtra + extrasTotal;
    const deposit = Math.round(total * exports.DEPOSIT_SHARE);
    return {
        price: { slot: base, weekendExtra, extrasTotal, total, deposit, balance: total - deposit, caution: hall.caution ?? 0 },
        extras,
        unknownExtras,
    };
}
function slotsClash(a, b) {
    return a === 'full_day' || b === 'full_day' || a === b;
}
function todayInCameroon(now = new Date()) {
    return new Date(now.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
}
function addDays(date, n) {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
//# sourceMappingURL=hall-pricing.js.map