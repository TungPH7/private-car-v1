import { mediaUrl } from '~/lib/media/media-url';
import { type ImageRef } from '~/lib/routes/route-schema';
import { type OpenGraphImages } from '~/lib/seo/metadata';

/**
 * The shared image of every page of the web, `og:image` (Story "Ảnh chia sẻ theo ngôn ngữ" of PCAR-8; SEO section of
 * the SPEC, "Open Graph và Twitter card"; AC32): a PNG drawn at request time by `[locale]/opengraph-image.tsx`, in the
 * language of the page and with the brand of the configuration (AC30).
 */

/** The size of the image, the large card of Open Graph and Twitter. */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/** The type of the image. */
export const SHARE_IMAGE_CONTENT_TYPE = 'image/png';

/**
 * How long a client or a proxy may keep the image: 30 seconds, as long as a page takes to show a new brand (AC30).
 * `ImageResponse` would otherwise mark it immutable for a year, and a new brand would not reach the image.
 */
export const SHARE_IMAGE_CACHE_CONTROL = 'public, max-age=30';

/** The seconds a crawler waits before it asks again for an image that could not be drawn. */
const RETRY_AFTER_SECONDS = 60;

/**
 * The tokens of the light theme the image uses, by their name in `src/styles/tokens.css` (ADR-0003). The image renderer
 * reads no stylesheet, so the image carries their values; `share-image.test.ts` keeps them equal to tokens.css. The
 * image has no dark version: a link preview has one image.
 */
export const shareImageTokens = {
  '--bg': '#f4f8fc',
  '--ink': '#0e1a2b',
  '--blue-text': '#0066e6',
  '--blue-strong': '#0055c4',
  '--blue-tint': '#e6f0ff',
  '--blue-bright': '#0070f8',
  '--accent': '#ff7a1a',
  // The placeholder photo of the hero: a gradient of sky, sea and sand, until the real photo of Epic F02.
  '--photo-sea':
    'radial-gradient(38% 34% at 64% 18%, #ffffffb3, #ffffff00 65%), linear-gradient(180deg, #74beff 0%, #b5e0ff 42%, #5ab8ea 53%, #1f91d3 65%, #0f6ead 82%, #e6d5b0 100%)',
} as const;

/** A colour of the tokens, `#rrggbb`, made fully transparent: a gradient from it to this keeps its hue. */
export function transparent(color: string): string {
  return `${color}00`;
}

/**
 * The answer when the image cannot be drawn, such as when Google Fonts fails: 503 and never cached, so that a crawler
 * asks again later and keeps no image without its fonts.
 */
export function shareImageUnavailable(): Response {
  return new Response(null, {
    status: 503,
    headers: { 'Cache-Control': 'no-store', 'Retry-After': String(RETRY_AFTER_SECONDS) },
  });
}

/** The image of the Open Graph of a page, `og:image`, and its alt, `og:image:alt`. */
export interface PageShareImage {
  images: OpenGraphImages | undefined;
  alt: string;
}

/**
 * The image of the Open Graph of a route page (SEO section of the SPEC of PCAR-52, "Ảnh chia sẻ (Open Graph)" and
 * USR-ROUT02):
 *  - the cover of the route when it has one: the normalized image itself at its fixed and absolute URL on the host of
 *    the web, `{SITE_URL}/media/<key>.jpg` (NFR14), never a URL of the bucket or a signed URL, with the width and height
 *    of the api, and the alt of the cover, "Private car route from {from} to {to}";
 *  - otherwise the shared image of the language of PCAR-8, which Next resolves for the parent segment, with its alt.
 */
export function routeShareImage({
  cover,
  coverAlt,
  siteImages,
  siteImageAlt,
}: {
  /** The cover of the route, from the api. */
  cover: ImageRef | null;
  /** The alt of the cover in the language of the page. */
  coverAlt: string;
  /** The shared image of the parent segments, `(await parent).openGraph?.images`. */
  siteImages: OpenGraphImages | undefined;
  /** The alt of the shared image in the language of the page, with the brand of the configuration. */
  siteImageAlt: string;
}): PageShareImage {
  if (cover === null) return { images: siteImages, alt: siteImageAlt };
  return {
    images: [{ url: mediaUrl(cover.key), width: cover.width, height: cover.height }],
    alt: coverAlt,
  };
}
