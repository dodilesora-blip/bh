"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HALL_EQUIPMENT = exports.HALL_EVENT_TYPES = exports.HALL_SLOTS = exports.HALL_SETTINGS = exports.HALL_KINDS = void 0;
exports.cleanEventHall = cleanEventHall;
exports.hallFromPrice = hallFromPrice;
const common_1 = require("@nestjs/common");
exports.HALL_KINDS = ['party_hall', 'reception_hall', 'outdoor', 'conference'];
exports.HALL_SETTINGS = ['indoor', 'outdoor', 'both'];
exports.HALL_SLOTS = ['full_day', 'day', 'evening'];
exports.HALL_EVENT_TYPES = ['wedding', 'dowry', 'birthday', 'baptism', 'meeting', 'wake', 'concert', 'party', 'other'];
exports.HALL_EQUIPMENT = [
    'sound', 'lighting', 'ac', 'generator', 'kitchen', 'stage', 'toilets', 'security', 'cleaning',
    'decoration', 'projector', 'wifi', 'dressing_room', 'parking',
];
const DEFAULT_TIMES = {
    full_day: { start: '08:00', end: '02:00' },
    day: { start: '08:00', end: '17:00' },
    evening: { start: '18:00', end: '02:00' },
};
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const num = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : undefined;
};
const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
const list = (v, allowed) => Array.isArray(v) ? [...new Set(v.filter((x) => allowed.includes(x)))] : [];
const time = (v) => (typeof v === 'string' && HHMM.test(v) ? v : undefined);
function cleanEventHall(raw) {
    if (!raw || typeof raw !== 'object')
        throw new common_1.BadRequestException('An event hall needs its details (eventHall)');
    const slots = {};
    for (const s of exports.HALL_SLOTS) {
        const r = raw.slots?.[s] ?? {};
        const price = num(r.price) ?? 0;
        slots[s] = {
            enabled: r.enabled === true && price > 0,
            price,
            start: time(r.start) ?? DEFAULT_TIMES[s].start,
            end: time(r.end) ?? DEFAULT_TIMES[s].end,
        };
    }
    const hall = {
        kind: pick(raw.kind, exports.HALL_KINDS, 'party_hall'),
        seated: num(raw.seated, 0, 100_000) ?? 0,
        standing: num(raw.standing, 0, 100_000),
        area: num(raw.area, 0, 1_000_000),
        setting: pick(raw.setting, exports.HALL_SETTINGS, 'indoor'),
        parkingSpots: num(raw.parkingSpots, 0, 10_000),
        eventTypes: list(raw.eventTypes, exports.HALL_EVENT_TYPES),
        otherEvents: undefined,
        equipment: list(raw.equipment, exports.HALL_EQUIPMENT),
        chairs: num(raw.chairs, 0, 100_000),
        tables: num(raw.tables, 0, 10_000),
        slots,
        weekendExtraPercent: num(raw.weekendExtraPercent, 0, 300) ?? 0,
        caution: num(raw.caution) ?? 0,
        extras: Array.isArray(raw.extras)
            ? raw.extras
                .map((e) => ({ name: String(e?.name ?? '').trim().slice(0, 60), price: num(e?.price) ?? 0 }))
                .filter((e) => e.name && e.price > 0)
                .slice(0, 20)
            : [],
        musicAllowed: raw.musicAllowed !== false,
        endTime: time(raw.endTime),
        alcoholAllowed: raw.alcoholAllowed !== false,
        outsideCateringAllowed: raw.outsideCateringAllowed !== false,
        setupHours: num(raw.setupHours, 0, 48),
        minNoticeDays: num(raw.minNoticeDays, 0, 365),
    };
    const other = String(raw.otherEvents ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 120);
    if (hall.eventTypes.includes('other') && other)
        hall.otherEvents = other;
    else
        delete hall.otherEvents;
    if (hall.seated < 1)
        throw new common_1.BadRequestException('Give how many guests the hall seats');
    if (!exports.HALL_SLOTS.some((s) => hall.slots[s].enabled)) {
        throw new common_1.BadRequestException('Give a price for at least one way to book the hall (full day, day or evening)');
    }
    return hall;
}
function hallFromPrice(hall) {
    return Math.min(...exports.HALL_SLOTS.filter((s) => hall.slots[s].enabled).map((s) => hall.slots[s].price));
}
//# sourceMappingURL=event-hall.js.map