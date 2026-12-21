// A faint pattern of small logos covers the whole photo as people see it, so it can't be
// cropped off, and it shows on light and dark photos alike.
import { WatermarkService } from './watermark.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const sharp: typeof import('sharp').default = require('sharp');

const photo = (width: number, height: number, background: string) =>
  sharp({ create: { width, height, channels: 3, background } });

/** Which quarters of a plain photo the pattern marks, and how strong it is at most */
async function coverage(buffer: Buffer) {
  const { data, info } = await sharp(buffer)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const plain = data[0];
  const quarters = new Set<string>();
  let strongest = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const d = Math.abs(data[(y * info.width + x) * info.channels] - plain);
      strongest = Math.max(strongest, d);
      if (d >= 8)
        quarters.add(
          `${x < info.width / 2 ? 'left' : 'right'}-${y < info.height / 2 ? 'top' : 'bottom'}`,
        );
    }
  }
  return { quarters, strongest, width: info.width, height: info.height };
}

const ALL = ['left-top', 'right-top', 'left-bottom', 'right-bottom'];

describe('photo watermark', () => {
  const service = new WatermarkService();

  it.each([['#ffffff'], ['#1f2937'], ['#8a8a8a']])(
    'shows faintly all over a %s photo',
    async (colour) => {
      const c = await coverage(
        await service.applyWatermark(
          await photo(1200, 900, colour).png().toBuffer(),
        ),
      );
      expect([...c.quarters].sort()).toEqual([...ALL].sort());
      expect(c.strongest).toBeGreaterThan(12); // seen
      expect(c.strongest).toBeLessThan(110); // but faint
    },
  );

  it.each([
    ['landscape', 1200, 900],
    ['wide', 1600, 900],
    ['square', 1000, 1000],
    ['portrait', 900, 1200],
    ['tall', 900, 1600],
  ])(
    'covers a %s photo, so cropping does not remove it',
    async (_name, w, h) => {
      const c = await coverage(
        await service.applyWatermark(
          await photo(w, h, '#1f2937').png().toBuffer(),
        ),
      );
      expect([...c.quarters].sort()).toEqual([...ALL].sort());
    },
  );

  it('turns a phone photo upright before stamping it', async () => {
    const sideways = await photo(1200, 800, '#334155')
      .jpeg({ quality: 100 })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const c = await coverage(await service.applyWatermark(sideways));
    expect([c.width, c.height]).toEqual([800, 1200]);
    expect([...c.quarters].sort()).toEqual([...ALL].sort());
  });

  it.each(['jpeg', 'png', 'webp'] as const)(
    'keeps the %s format',
    async (format) => {
      const out = await service.applyWatermark(
        await photo(640, 480, '#456').toFormat(format).toBuffer(),
      );
      expect((await sharp(out).metadata()).format).toBe(format);
    },
  );

  it('fits a big phone photo inside 2048 px, keeping its shape', async () => {
    const out = await service.applyWatermark(
      await photo(4032, 3024, '#456').jpeg().toBuffer(),
    );
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([2048, 1536]);
  });

  it('keeps full colour detail in JPEG photos', async () => {
    const out = await service.applyWatermark(
      await photo(1200, 900, '#456').jpeg().toBuffer(),
    );
    expect((await sharp(out).metadata()).chromaSubsampling).toBe('4:4:4');
  });

  it.each([
    [4000, 120],
    [120, 4000],
    [60, 60],
    [8, 8],
    [1, 1],
  ])('accepts an odd %i × %i photo, fitted inside 2048 px', async (w, h) => {
    const out = await service.applyWatermark(
      await photo(w, h, '#456').png().toBuffer(),
    );
    const meta = await sharp(out).metadata();
    // Fitted inside 2048 px, never enlarged
    const fit = Math.min(1, 2048 / Math.max(w, h));
    expect([meta.width, meta.height]).toEqual([
      Math.max(1, Math.round(w * fit)),
      Math.max(1, Math.round(h * fit)),
    ]);
  });
});
