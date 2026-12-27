/**
 * The path of an image on the web (NFR5, NFR14 of the SPEC of PCAR-52; section "Ảnh" of its plan, "Đọc ảnh"). Apart from
 * media-url.ts, which reads the SITE_URL of the server: a client component shows an image too, the QR code of WeChat in
 * the app chooser (AC15 of PCAR-152).
 */

/** The folder of the images on the host of the web. */
export const MEDIA_PATH_PREFIX = '/media/';

/** The api stores every image as a JPEG. */
export const MEDIA_EXTENSION = '.jpg';

/**
 * The path of an image on the host of the web, for HTML and `next/image`. The key is that of an `ImageRef`, whose format
 * `route-schema.ts` has checked on the response of the api.
 */
export function mediaPath(key: string): string {
  return `${MEDIA_PATH_PREFIX}${key}${MEDIA_EXTENSION}`;
}
