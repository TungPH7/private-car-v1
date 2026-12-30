import 'server-only';

import { createHash, timingSafeEqual } from 'node:crypto';

import * as z from 'zod';

/**
 * The revalidation webhook of the web (API Contract "Webhook làm mới của web" of the plan of PCAR-8, NFR12): which
 * tags of the cache the api may refresh, and how the web checks that the caller holds the shared secret.
 */

/**
 * The tags the webhook may refresh. `RevalidationTag` of the api holds the same list: each later Epic adds the tags of
 * its data to both. `routes` (PCAR-52) covers every route datum; the web takes it before the api sends it, so a web
 * rolled back to an older build still takes the two tags of PCAR-8, which the api sends in a call of their own.
 * `info-pages` (PCAR-152) covers the texts of the information pages, for the same reason in a call of its own too, and
 * `fleet` (PCAR-154) the vehicle types and the drivers, in one more.
 */
export const REVALIDATION_TAGS = [
  'brand',
  'holiday-theme',
  'routes',
  'info-pages',
  'fleet',
] as const;
export type RevalidationTag = (typeof REVALIDATION_TAGS)[number];

/** The most tags one call may name. */
export const MAX_REVALIDATION_TAGS = 10;

const revalidateRequestSchema = z.object({
  tags: z
    .array(z.enum(REVALIDATION_TAGS))
    .min(1)
    .max(MAX_REVALIDATION_TAGS)
    .refine((tags) => new Set(tags).size === tags.length),
});

/**
 * The tags of a webhook body, `{ tags }` with 1 to 10 distinct tags of the allow list, or `undefined` when the body has
 * any other shape or names a tag outside the list.
 */
export function parseRevalidationTags(body: unknown): RevalidationTag[] | undefined {
  const result = revalidateRequestSchema.safeParse(body);
  return result.success ? result.data.tags : undefined;
}

// RFC 9110: the scheme of credentials is case-insensitive, and one or more spaces separate it from the token.
const BEARER_CREDENTIALS = /^Bearer +(.*)$/i;

/** SHA-256 of a value: two digests always have the same length, so comparing them tells nothing of the secret's. */
function digestOf(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Whether the `Authorization` header of a call is `Bearer <secret>`. The token and the secret are compared in constant
 * time (`crypto.timingSafeEqual`, NFR12) through their digests, so neither the time nor the answer depends on how many
 * leading bytes match or on how long the secret is.
 */
export function isAuthorizedRevalidation(authorization: string | null, secret: string): boolean {
  const token = authorization === null ? undefined : BEARER_CREDENTIALS.exec(authorization)?.[1];
  if (!token) return false;
  return timingSafeEqual(digestOf(token), digestOf(secret));
}
