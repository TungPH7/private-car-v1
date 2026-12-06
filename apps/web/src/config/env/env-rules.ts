/**
 * The formats of the server variables of NFR15 (plan of PCAR-8, Environment Variables), in one place for the env schema
 * of `server.ts` and the start-up report of `env-issues.ts`, so the two never disagree on what is malformed.
 *
 * Pure and with no import: `server.ts` sits on the import path of `next.config.ts`, where the `~` alias does not
 * resolve, so it imports this file by a relative path.
 */

/** The one value of SITE_INDEXING that turns indexing on; anything else, or nothing, leaves it off. */
export const SITE_INDEXING_ON = 'true';

/** A GA4 measurement ID, such as `G-TEST000000`. */
export const GA4_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/;

/** A Google Ads ID (the conversion ID of gtag.js), such as `AW-000000000`. */
export const GOOGLE_ADS_ID_PATTERN = /^AW-\d+$/;

/** The shortest secret of the revalidation webhook, in bytes of UTF-8. */
export const REVALIDATE_SECRET_MIN_BYTES = 32;

/** The protocols the public URL of the web may have. */
export const SITE_URL_PROTOCOL = /^https?$/;

const encoder = new TextEncoder();

/** Whether the webhook secret is long enough: counted in bytes, as the server compares it byte by byte. */
export function isUsableRevalidateSecret(value: string): boolean {
  return encoder.encode(value).length >= REVALIDATE_SECRET_MIN_BYTES;
}
