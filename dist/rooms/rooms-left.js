"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.closesAll = void 0;
exports.roomCapacity = roomCapacity;
exports.roomsTaken = roomsTaken;
exports.leftByNight = leftByNight;
const DAY = 86_400_000;
const startOfDay = (d) => { const x = new Date(d); return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()); };
const key = (ms) => new Date(ms).toISOString().slice(0, 10);
function roomCapacity(room) {
    const q = Number(room?.quantity);
    return Number.isFinite(q) && q >= 1 ? Math.floor(q) : 1;
}
const closesAll = (block, capacity) => !(Number(block.units) > 0) || Number(block.units) >= capacity;
exports.closesAll = closesAll;
function roomsTaken(blocks, stays, capacity, from, to) {
    const first = startOfDay(from);
    const end = to.getTime();
    const taken = new Map();
    const add = (a, b, n) => {
        for (let d = Math.max(a, first); d < Math.min(b, end); d += DAY)
            taken.set(key(d), (taken.get(key(d)) ?? 0) + n);
    };
    for (const s of stays)
        add(startOfDay(s.checkIn), startOfDay(s.checkOut), 1);
    for (const b of blocks)
        add(startOfDay(b.from), new Date(b.to).getTime(), (0, exports.closesAll)(b, capacity) ? capacity : Number(b.units));
    return taken;
}
function leftByNight(taken, capacity) {
    return Object.fromEntries([...taken.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([night, n]) => [night, Math.max(0, capacity - n)]));
}
//# sourceMappingURL=rooms-left.js.map