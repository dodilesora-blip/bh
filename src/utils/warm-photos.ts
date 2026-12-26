/**
 * The sizes the app asks for (keep equal to LISTING_WIDTHS and listingPhoto in the app's
 * utils/imageOptimizer.ts). Cloudinary makes a size the first time someone asks for it, which
 * takes several seconds: asking right after the upload means no guest is that first person.
 */
export const APP_PHOTO_WIDTHS = [240, 480, 720, 1080];

export const appPhotoUrl = (url: string, width: number): string =>
  url.replace('/image/upload/', `/image/upload/e_improve:indoor:60/c_limit,w_${width}/e_sharpen:40,f_webp,q_auto:eco/`);

/** Asks for them one after the other, in the background. A failure changes nothing: the first viewer waits, as before. */
export async function warmPhotos(urls: string[]): Promise<void> {
  if (process.env.NODE_ENV === 'test') return;
  for (const url of urls) {
    if (!/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url)) continue;
    for (const width of APP_PHOTO_WIDTHS) {
      try {
        const res = await fetch(appPhotoUrl(url, width), { signal: AbortSignal.timeout(30_000) });
        await res.arrayBuffer();
      } catch { /* the next size may still work */ }
    }
  }
}
