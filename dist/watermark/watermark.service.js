"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var WatermarkService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WatermarkService = void 0;
const common_1 = require("@nestjs/common");
const horohouse_label_1 = require("./horohouse-label");
const sharp = require('sharp');
const MAX_UPLOAD_BYTES = 9.5 * 1024 * 1024;
const MAX_EDGE = 2048;
const TILE = 0.43;
const STRENGTH = 0.16;
const ANGLE = -24;
let WatermarkService = WatermarkService_1 = class WatermarkService {
    logger = new common_1.Logger(WatermarkService_1.name);
    pattern(width, height) {
        const short = Math.min(width, height);
        const t = Math.max(1, Math.min(short, Math.round(short * TILE)));
        const size = t * 0.086;
        const cap = size * 0.42;
        const gap = size * 0.3;
        const scale = cap / horohouse_label_1.HOROHOUSE_LABEL.capHeight;
        const total = size + gap + horohouse_label_1.HOROHOUSE_LABEL.width * scale;
        const blur = size * 0.08;
        const n = (x) => x.toFixed(3);
        const { ring } = horohouse_label_1.HOROHOUSE_MARK;
        const stamp = (cx, cy) => `
    <g transform="rotate(${ANGLE} ${n(cx)} ${n(cy)}) translate(${n(cx - total / 2)} ${n(cy - size / 2)})">
      <g transform="scale(${(size / horohouse_label_1.HOROHOUSE_MARK.size).toFixed(6)})">
        <circle cx="${ring.centre}" cy="${ring.centre}" r="${ring.radius}" fill="none" stroke="#FFFFFF" stroke-width="${ring.stroke}"/>
        <path fill="#FFFFFF" d="${horohouse_label_1.HOROHOUSE_MARK.d}"/>
      </g>
      <path fill="#FFFFFF" transform="translate(${n(size + gap)} ${n((size + cap) / 2)}) scale(${scale.toFixed(6)})" d="${horohouse_label_1.HOROHOUSE_LABEL.d}"/>
    </g>`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}">
  <defs>
    <filter id="edge" filterUnits="userSpaceOnUse" x="0" y="0" width="${t}" height="${t}">
      <feGaussianBlur in="SourceAlpha" stdDeviation="${n(blur)}"/>
      <feComponentTransfer><feFuncA type="linear" slope="0.6"/></feComponentTransfer>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <g opacity="${STRENGTH}" filter="url(#edge)">${stamp(t * 0.25, t * 0.25)}${stamp(t * 0.75, t * 0.75)}
  </g>
</svg>`;
        return { input: Buffer.from(svg), tile: true };
    }
    async applyWatermark(imageBuffer) {
        const { width = 800, height = 600, orientation = 1, format, } = await sharp(imageBuffer).metadata();
        const [upW, upH] = orientation >= 5 ? [height, width] : [width, height];
        const fit = Math.min(1, MAX_EDGE / Math.max(upW, upH));
        const w = Math.max(1, Math.round(upW * fit));
        const h = Math.max(1, Math.round(upH * fit));
        const overlay = this.pattern(w, h);
        const save = (quality) => {
            const stamped = sharp(imageBuffer)
                .rotate()
                .resize(w, h, { fit: 'fill', kernel: 'lanczos3' })
                .composite([overlay]);
            if (format === 'jpeg') {
                stamped.jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:4:4' });
            }
            else if (format === 'webp') {
                stamped.webp({ quality, smartSubsample: true });
            }
            return stamped.toBuffer();
        };
        const out = await save(90);
        return out.length > MAX_UPLOAD_BYTES ? save(82) : out;
    }
};
exports.WatermarkService = WatermarkService;
exports.WatermarkService = WatermarkService = WatermarkService_1 = __decorate([
    (0, common_1.Injectable)()
], WatermarkService);
//# sourceMappingURL=watermark.service.js.map