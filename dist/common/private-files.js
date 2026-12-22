"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRIVATE_IMAGE = void 0;
exports.publicIdFromUrl = publicIdFromUrl;
exports.viewLink = viewLink;
exports.signPrivateLinks = signPrivateLinks;
const cloudinary_1 = require("cloudinary");
exports.PRIVATE_IMAGE = { type: 'authenticated', resource_type: 'image' };
const LINK_SECONDS = 15 * 60;
function publicIdFromUrl(url) {
    const m = /\/image\/authenticated\/(?:s--[^/]+--\/)?(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i.exec(url);
    return m ? decodeURIComponent(m[1]) : null;
}
function viewLink(url, publicId) {
    if (!url)
        return url ?? undefined;
    if (!/\/image\/authenticated\//.test(url))
        return url;
    const id = publicId || publicIdFromUrl(url);
    if (!id)
        return url;
    return cloudinary_1.v2.url(id, {
        type: 'authenticated',
        resource_type: 'image',
        sign_url: true,
        secure: true,
        expires_at: Math.floor(Date.now() / 1000) + LINK_SECONDS,
    });
}
function signPrivateLinks(value, keys) {
    const plain = value && typeof value.toObject === 'function' ? value.toObject() : value;
    const walk = (node) => {
        if (Array.isArray(node))
            return node.map(walk);
        if (!node || typeof node !== 'object' || node instanceof Date)
            return node;
        if (typeof node.toHexString === 'function')
            return node;
        const out = {};
        for (const [k, v] of Object.entries(node)) {
            if (keys.includes(k) && typeof v === 'string') {
                out[k] = viewLink(v, node[k.replace(/Url$/, 'PublicId')]);
            }
            else if (keys.includes(k) && Array.isArray(v)) {
                out[k] = v.map((x) => (typeof x === 'string' ? viewLink(x) : walk(x)));
            }
            else {
                out[k] = walk(v && typeof v.toObject === 'function' ? v.toObject() : v);
            }
        }
        return out;
    };
    return walk(plain);
}
//# sourceMappingURL=private-files.js.map