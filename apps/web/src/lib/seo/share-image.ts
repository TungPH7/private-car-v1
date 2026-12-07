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
