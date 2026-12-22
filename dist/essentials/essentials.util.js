"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.round = exports.both = exports.escapeRegex = void 0;
exports.cityKey = cityKey;
exports.slugify = slugify;
exports.deliveryCode = deliveryCode;
exports.orderNumber = orderNumber;
exports.inviteCode = inviteCode;
const crypto_1 = require("crypto");
function cityKey(s) {
    return String(s ?? '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .trim()
        .toLowerCase();
}
function slugify(s) {
    return cityKey(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'shop';
}
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
exports.escapeRegex = escapeRegex;
function deliveryCode(secret, partId) {
    const h = (0, crypto_1.createHmac)('sha256', secret).update(`ess-delivery:${partId}`).digest('hex');
    return String(parseInt(h.slice(0, 8), 16) % 10000).padStart(4, '0');
}
const both = (s) => ({ en: s, fr: s });
exports.both = both;
function orderNumber() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 6; i++)
        out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return `HK-${out}`;
}
function inviteCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 8; i++)
        out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return out;
}
const round = (n) => Math.round(n);
exports.round = round;
//# sourceMappingURL=essentials.util.js.map