import { MEDIA_EXTENSION, mediaPath } from '~/lib/media/media-path';
import { absoluteUrl } from '~/lib/seo/site-url';

/**
 * The URL of an image on the web (NFR5, NFR14 of the SPEC of PCAR-52; section "Ảnh" of its plan, "Đọc ảnh"). Each
 * normalized image of the api has one fixed path on the host of the web, `/media/<key>.jpg`, served by
 * `src/app/media/[file]/route.ts`. Its key changes when the image changes, so the path is cached for a year. Visitors
 * and search engines only ever see this path: never a URL of the bucket, a signed URL of S3, or a URL of the api.
 */

/** A file of the folder: 32 lowercase hex digits, the key of the api, then `.jpg`. Nothing else, not even a query. */
const MEDIA_FILE_PATTERN = /^[0-9a-f]{32}\.jpg$/;

/**
 * The absolute URL of an image on the SITE_URL of the server, for `og:image` and the `ImageObject` of JSON-LD (SEO
 * section of the SPEC, USR-ROUT02): the normalized image itself, never through `/_next/image`. Read at request time,
 * like every absolute URL of the web.
 */
export function mediaUrl(key: string): string {
  return absoluteUrl(mediaPath(key));
}

/**
 * The key of a file name of the folder, or `null` for any name of another format, such as an uppercase key, a key of
 * 31 digits, a parent folder or a query: such a name never reaches the api.
 */
export function mediaKeyOf(file: string): string | null {
  return MEDIA_FILE_PATTERN.test(file) ? file.slice(0, -MEDIA_EXTENSION.length) : null;
}
