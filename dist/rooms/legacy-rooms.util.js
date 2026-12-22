"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseLegacyRooms = parseLegacyRooms;
const room_schema_1 = require("./schemas/room.schema");
const BED_ALIASES = {
    single: room_schema_1.BedType.SINGLE,
    double: room_schema_1.BedType.DOUBLE,
    queen: room_schema_1.BedType.QUEEN,
    king: room_schema_1.BedType.KING,
    bunk: room_schema_1.BedType.BUNK,
    sofa: room_schema_1.BedType.SOFA,
    sofa_bed: room_schema_1.BedType.SOFA,
    'sofa bed': room_schema_1.BedType.SOFA,
    sofabed: room_schema_1.BedType.SOFA,
};
function roomTypeOf(name, bed) {
    const n = name.toLowerCase();
    if (/suite/.test(n))
        return room_schema_1.RoomType.SUITE;
    if (/penthouse/.test(n))
        return room_schema_1.RoomType.PENTHOUSE;
    if (/deluxe|luxe/.test(n))
        return room_schema_1.RoomType.DELUXE;
    if (/famil/.test(n))
        return room_schema_1.RoomType.FAMILY;
    if (/studio/.test(n))
        return room_schema_1.RoomType.STUDIO;
    if (/dorm/.test(n))
        return room_schema_1.RoomType.DORMITORY;
    if (/twin|jumel/.test(n))
        return room_schema_1.RoomType.TWIN;
    if (/single|simple|individ/.test(n) || bed === room_schema_1.BedType.SINGLE)
        return room_schema_1.RoomType.SINGLE;
    return room_schema_1.RoomType.DOUBLE;
}
const whole = (v) => {
    const n = parseInt((v ?? '').trim(), 10);
    return Number.isFinite(n) ? n : NaN;
};
function parseLegacyRooms(keywords) {
    if (!Array.isArray(keywords))
        return [];
    const rooms = [];
    for (const kw of keywords) {
        if (typeof kw !== 'string' || !kw.startsWith('room:'))
            continue;
        const [rawName, rawBed, rawPrice, rawGuests, rawQty] = kw.slice(5).split('|');
        const name = (rawName ?? '').trim() || 'Room';
        const bedType = BED_ALIASES[(rawBed ?? '').trim().toLowerCase()] ?? room_schema_1.BedType.DOUBLE;
        const price = whole(rawPrice);
        const guests = whole(rawGuests);
        const qty = whole(rawQty);
        rooms.push({
            name: name.slice(0, 100),
            roomType: roomTypeOf(name, bedType),
            bedType,
            ...(price > 0 ? { price } : {}),
            maxGuests: guests >= 1 ? guests : 2,
            quantity: qty >= 1 ? qty : 1,
        });
    }
    return rooms;
}
//# sourceMappingURL=legacy-rooms.util.js.map