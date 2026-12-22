"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.unsubscribeToken = unsubscribeToken;
exports.isValidUnsubscribeToken = isValidUnsubscribeToken;
const crypto = require("crypto");
function secret() {
    return process.env.NEWSLETTER_SECRET || process.env.JWT_SECRET || '';
}
function unsubscribeToken(email) {
    return crypto
        .createHmac('sha256', secret())
        .update(`unsubscribe:${String(email).trim().toLowerCase()}`)
        .digest('hex');
}
function isValidUnsubscribeToken(email, token) {
    if (!secret() || typeof email !== 'string' || typeof token !== 'string')
        return false;
    const a = Buffer.from(unsubscribeToken(email));
    const b = Buffer.from(token);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}
//# sourceMappingURL=unsubscribe-token.js.map