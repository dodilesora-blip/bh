"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OFF_PLATFORM_ALERT_AT = void 0;
exports.offPlatformReason = offPlatformReason;
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const WHATSAPP = /\b(whats?\s?app|watsap+|whatsap+|wa\.me|wsp)\b/i;
const PAY_OUTSIDE = new RegExp([
    '\\bmomo\\b',
    'mobile\\s?money',
    'orange\\s?money',
    'mtn\\s?money',
    'airtel\\s?money',
    'western\\s?union',
    'money\\s?gram',
    'pay\\s+(me\\s+)?(directly|outside|off\\s+the\\s+app|by\\s+transfer)',
    'outside\\s+(the\\s+)?(app|horohouse)',
    'pa(y|i)(e|er|ez)?[\\s-]+(moi\\s+)?(directement|en\\s+direct|hors)',
    'paiement\\s+direct',
    'hors\\s+(de\\s+)?(l[\'’]\\s?app(lication)?|horohouse)',
    'en\\s+dehors\\s+(de\\s+)?(l[\'’]\\s?app(lication)?|horohouse)',
].join('|'), 'i');
function hasPhoneNumber(text) {
    const re = /\+?\d[\d\s.\-()]{7,}\d/g;
    let m;
    while ((m = re.exec(text))) {
        const run = m[0];
        const after = text.slice(m.index + run.length).trimStart().toLowerCase();
        if (/^(f\b|fcfa|cfa|xaf|frs?\b|francs?)/.test(after))
            continue;
        let d = run.replace(/\D/g, '');
        if (d.startsWith('00'))
            d = d.slice(2);
        if (d.length === 12 && d.startsWith('237'))
            d = d.slice(3);
        if (d.length === 9 && /^[62]/.test(d))
            return true;
        if (run.startsWith('+') && d.length >= 10 && d.length <= 15)
            return true;
    }
    return false;
}
function offPlatformReason(text) {
    if (!text)
        return null;
    const t = String(text);
    if (PAY_OUTSIDE.test(t))
        return 'pay_outside';
    if (WHATSAPP.test(t))
        return 'whatsapp';
    if (EMAIL.test(t))
        return 'email';
    if (hasPhoneNumber(t))
        return 'phone';
    return null;
}
exports.OFF_PLATFORM_ALERT_AT = 3;
//# sourceMappingURL=off-platform.js.map