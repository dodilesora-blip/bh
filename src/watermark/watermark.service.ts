import { Injectable, Logger } from '@nestjs/common';
import { HOROHOUSE_LABEL, HOROHOUSE_MARK } from './horohouse-label';
// sharp 0.35 ships ESM-style types; at runtime require() still returns the function
// eslint-disable-next-line @typescript-eslint/no-var-requires
const sharp: typeof import('sharp').default = require('sharp');

/** Cloudinary refuses images above 10 MB */
const MAX_UPLOAD_BYTES = 9.5 * 1024 * 1024;
/** Longest side of a stored photo: sharp on a phone held sideways and on a laptop */
const MAX_EDGE = 2048;

/** One tile of the pattern, as a share of the photo's shorter side: two logos per tile */
const TILE = 0.43;
/** How strong the logos are: faint, so the home stays the subject */
const STRENGTH = 0.16;
/** The logos lean like a stamp */
const ANGLE = -24;

@Injectable()
export class WatermarkService {
  private readonly logger = new Logger(WatermarkService.name);

  /**
   * A faint pattern of small HH logos with the name, tilted and repeated across the whole
   * photo, so it can't be cropped off. White with a soft dark edge: it shows on dark rooms and
   * on white walls alike.
   *
   * Only one tile is drawn (two logos, the second offset half a tile so rows are staggered),
   * and sharp repeats it (tile: true). A layer the size of a phone photo would cost ~50 MB of
   * memory per upload.
   *
   * Drawn as vector outlines (<path>), never as <text>. librsvg (what sharp uses for SVG) only
   * renders fonts installed on the machine and ignores @font-face, and the server image has
   * none: every letter came out as a square. Outlines need no font.
   */
  private pattern(
    width: number,
    height: number,
  ): { input: Buffer; tile: true } {
    const short = Math.min(width, height);
    // Never larger than the photo (sharp refuses that)
    const t = Math.max(1, Math.min(short, Math.round(short * TILE)));
    const size = t * 0.086; // the logo
    const cap = size * 0.42; // capital letters of the name
    const gap = size * 0.3;
    const scale = cap / HOROHOUSE_LABEL.capHeight;
    const total = size + gap + HOROHOUSE_LABEL.width * scale;
    const blur = size * 0.08;

    const n = (x: number) => x.toFixed(3);
    const { ring } = HOROHOUSE_MARK;
    // One logo + name, centred on (cx, cy) and tilted
    const stamp = (cx: number, cy: number) => `
    <g transform="rotate(${ANGLE} ${n(cx)} ${n(cy)}) translate(${n(cx - total / 2)} ${n(cy - size / 2)})">
      <g transform="scale(${(size / HOROHOUSE_MARK.size).toFixed(6)})">
        <circle cx="${ring.centre}" cy="${ring.centre}" r="${ring.radius}" fill="none" stroke="#FFFFFF" stroke-width="${ring.stroke}"/>
        <path fill="#FFFFFF" d="${HOROHOUSE_MARK.d}"/>
      </g>
      <path fill="#FFFFFF" transform="translate(${n(size + gap)} ${n((size + cap) / 2)}) scale(${scale.toFixed(6)})" d="${HOROHOUSE_LABEL.d}"/>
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

  /**
   * The photo as it's stored: turned upright, no bigger than MAX_EDGE, stamped, and saved
   * once in high quality. This file is what Cloudinary keeps as-is (no re-save there), so
   * every step that loses detail happens here, once.
   */
  async applyWatermark(imageBuffer: Buffer): Promise<Buffer> {
    const {
      width = 800,
      height = 600,
      orientation = 1,
      format,
    } = await sharp(imageBuffer).metadata();
    // Phone photos carry their rotation in EXIF: 5 to 8 are a quarter turn, so the picture
    // people see has its sides swapped
    const [upW, upH] = orientation >= 5 ? [height, width] : [width, height];
    // Its size once fitted inside MAX_EDGE (never enlarged)
    const fit = Math.min(1, MAX_EDGE / Math.max(upW, upH));
    const w = Math.max(1, Math.round(upW * fit));
    const h = Math.max(1, Math.round(upH * fit));
    const overlay = this.pattern(w, h);

    // One pass: upright, resized with the sharpest filter, stamped (sharp composites after
    // resizing) and saved once. Colours keep full detail (4:4:4) instead of half (4:2:0),
    // which kept edges of walls and furniture crisp.
    const save = (quality: number) => {
      const stamped = sharp(imageBuffer)
        .rotate()
        .resize(w, h, { fit: 'fill', kernel: 'lanczos3' })
        .composite([overlay]);
      if (format === 'jpeg') {
        stamped.jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:4:4' });
      } else if (format === 'webp') {
        stamped.webp({ quality, smartSubsample: true });
      }
      return stamped.toBuffer();
    };

    const out = await save(90);
    return out.length > MAX_UPLOAD_BYTES ? save(82) : out;
  }
}
