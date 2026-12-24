"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeRegex = void 0;
exports.cityRegex = cityRegex;
const escapeRegex = (v, max = 100) => String(v ?? '').slice(0, max).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
exports.escapeRegex = escapeRegex;
const ACCENTS = { a: 'aàâä', c: 'cç', e: 'eéèêë', i: 'iîï', o: 'oôö', u: 'uùûü' };
function cityRegex(city) {
    const plain = String(city).trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return new RegExp(`^\\s*${(0, exports.escapeRegex)(plain).replace(/[aceiou]/g, (c) => `[${ACCENTS[c]}]`)}\\s*$`, 'i');
}
//# sourceMappingURL=regex.util.js.map