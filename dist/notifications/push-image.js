"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pushImageUrl = pushImageUrl;
exports.listingCoverUrl = listingCoverUrl;
function pushImageUrl(raw) {
    if (!raw || typeof raw !== 'string')
        return undefined;
    const url = raw.trim();
    if (!/^https:\/\//i.test(url))
        return undefined;
    if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
        if (/\/upload\/[a-z]_[^/]*\//i.test(url))
            return url;
        return url.replace('/upload/', '/upload/f_jpg,q_auto,w_1024,c_limit/');
    }
    return url;
}
function listingCoverUrl(images) {
    if (!Array.isArray(images) || !images.length)
        return undefined;
    const main = images.find((i) => i?.isMain && i?.url) ?? images.find((i) => i?.url);
    return pushImageUrl(main?.url);
}
//# sourceMappingURL=push-image.js.map