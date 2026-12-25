"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidConfirmToken = exports.confirmToken = exports.isValidUnsubscribeToken = exports.unsubscribeToken = void 0;
const crypto = require("crypto");
function secret() {
    return process.env.NEWSLETTER_SECRET || process.env.JWT_SECRET || '';
}
function sign(purpose, email) {
    return crypto
        .createHmac('sha256', secret())
        .update(`${purpose}:${String(email).trim().toLowerCase()}`)
        .digest('hex');
}
function isValid(purpose, email, token) {
    if (!secret() || typeof email !== 'string' || typeof token !== 'string')
        return false;
    const a = Buffer.from(sign(purpose, email));
    const b = Buffer.from(token);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const unsubscribeToken = (email) => sign('unsubscribe', email);
exports.unsubscribeToken = unsubscribeToken;
const isValidUnsubscribeToken = (email, token) => isValid('unsubscribe', email, token);
exports.isValidUnsubscribeToken = isValidUnsubscribeToken;
const confirmToken = (email) => sign('confirm', email);
exports.confirmToken = confirmToken;
const isValidConfirmToken = (email, token) => isValid('confirm', email, token);
exports.isValidConfirmToken = isValidConfirmToken;
//# sourceMappingURL=unsubscribe-token.js.map