import * as z from 'zod';

import { type Locale, locales } from '~/config/i18n';
import { type ImageRef, imageRefSchema } from '~/lib/routes/route-schema';
import type { RevalidationTag } from '~/lib/site-settings/revalidation';

/**
 * The information pages of the api as the web uses them (API Contract "Trang thông tin công khai" of the plan of Epic
 * PCAR-152): `GET /api/v1/info-pages/{page}?locale=`. The response is data from outside the web: the schema checks its
 * shape, and a response of another shape fails as a whole, so the page keeps its last good text (NFR4).
 */

/** The endpoint of the information pages: `GET INFO_PAGES_API_PATH/{page}?locale=`. */
export const INFO_PAGES_API_PATH = '/api/v1/info-pages';

/** The tag of the texts of the information pages in the cache of the web; the api sends it in a call of its own. */
export const INFO_PAGES_TAG = 'info-pages' as const satisfies RevalidationTag;

/** The three policies, one template (USR-INFO05), in the order of their links. */
export const policyCodes = ['cancellation-policy', 'privacy-policy', 'terms'] as const;
export type PolicyCode = (typeof policyCodes)[number];

/** The pages whose text the admin edits. */
export const infoPageCodes = ['about', 'how-booking-works', ...policyCodes] as const;
export type InfoPageCode = (typeof infoPageCodes)[number];

/** The information pages by the name of their path: those of the api, and the FAQ, whose words are the web's own. */
export type InfoPageName = InfoPageCode | 'faq';

/** The logical href of an information page, the same in every language (Q12 of the SPEC). */
export function infoPageHref(page: InfoPageName): `/${InfoPageName}` {
  return `/${page}`;
}

/** The logical href of the Contact page (USR-INFO02), whose words are the web's own: it is no page of the api. */
export const CONTACT_HREF = '/contact';

export interface InfoPageResponse {
  readonly page: InfoPageCode;
  /** The language asked for. */
  readonly locale: Locale;
  /** The language of the text: English when the page has no text yet in the language asked for (AC5). */
  readonly contentLocale: Locale;
  /** The languages the page has a text in: the ones that are indexed, in hreflang and in the sitemap. */
  readonly locales: readonly Locale[];
  /** The H1. Like `seoDescription` and `body`, it may hold `{brand}`. */
  readonly title: string;
  /** The meta description. */
  readonly seoDescription: string;
  /** The short Markdown `parseMarkdown()` reads. */
  readonly body: string;
  /** When the admin last saved the page, in any language: ISO 8601. */
  readonly contentUpdatedAt: string;
  /** The photo of the page; only About us has one. */
  readonly image: ImageRef | null;
}

const localeSchema = z.enum(locales);

/** The response of `GET /api/v1/info-pages/{page}?locale=`. */
export const infoPageResponseSchema: z.ZodType<InfoPageResponse, unknown> = z.object({
  page: z.enum(infoPageCodes),
  locale: localeSchema,
  contentLocale: localeSchema,
  locales: z.array(localeSchema).min(1),
  title: z.string(),
  seoDescription: z.string(),
  body: z.string(),
  contentUpdatedAt: z.iso.datetime(),
  image: imageRefSchema.nullable(),
});
