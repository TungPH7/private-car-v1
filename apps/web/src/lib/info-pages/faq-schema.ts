import { z } from 'zod';

import { type Locale, locales } from '~/config/i18n';

/**
 * The FAQ as `GET /api/v1/faq` returns it (API Contract "FAQ công khai" of docs/specs/PCAR-152/plan.md). It is data from
 * outside the web: the schema checks its shape, and a response of another shape fails as a whole, so the page keeps its
 * last good questions (NFR4).
 */

/** The endpoint of the FAQ: `GET FAQ_API_PATH?locale=`. */
export const FAQ_API_PATH = '/api/v1/faq';

/** The four fixed groups of the questions, in the order of the page (AC8 of Epic PCAR-152). */
export const faqGroups = ['booking', 'prices', 'airport', 'changes'] as const;
export type FaqGroup = (typeof faqGroups)[number];

export interface FaqItem {
  readonly id: string;
  readonly group: FaqGroup;
  /** Like `answer`, it may hold `{brand}`. */
  readonly question: string;
  /** The short Markdown `parseMarkdown()` reads. */
  readonly answer: string;
}

export interface FaqResponse {
  /** The language asked for. */
  readonly locale: Locale;
  /** The language of the questions: English when none shows in the language asked for (AC9). */
  readonly contentLocale: Locale;
  /** The languages with a question that shows: the ones that are indexed, in hreflang and in the sitemap. */
  readonly locales: readonly Locale[];
  /** Only the questions that show, each group in the order of the admin. None at all: a page with no question. */
  readonly items: readonly FaqItem[];
}

const localeSchema = z.enum(locales);

/** The response of `GET /api/v1/faq?locale=`. */
export const faqResponseSchema: z.ZodType<FaqResponse, unknown> = z.object({
  locale: localeSchema,
  contentLocale: localeSchema,
  locales: z.array(localeSchema),
  items: z.array(
    z.object({
      id: z.string(),
      group: z.enum(faqGroups),
      question: z.string(),
      answer: z.string(),
    }),
  ),
});
