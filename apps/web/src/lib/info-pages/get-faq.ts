import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { type Locale, locales } from '~/config/i18n';
import { ApiError } from '~/lib/http/api-error';
import { httpGet } from '~/lib/http/client';
import { FAQ_API_PATH, type FaqResponse, faqResponseSchema } from '~/lib/info-pages/faq-schema';
import { INFO_PAGES_TAG } from '~/lib/info-pages/info-page-schema';
import { logger } from '~/lib/logger/app-logger';
import {
  LastGoodStore,
  ROUTES_FALLBACK_LIFE,
  ROUTES_FRESH_LIFE,
  ROUTES_TIMEOUT_MS,
} from '~/lib/routes/route-cache';

/** The last good answer of each language, as for the information pages (NFR4 of PCAR-152). */
const lastGoodFaqs = new LastGoodStore<FaqResponse>(locales.length);

/**
 * Reads the questions of the FAQ from the api in a language, or throws an `ApiError` when the api fails, is too slow, or
 * answers a malformed body or another language.
 */
export async function fetchFaq(
  locale: Locale,
  timeoutMs: number = ROUTES_TIMEOUT_MS,
): Promise<FaqResponse> {
  const data = await httpGet(
    `${FAQ_API_PATH}?${new URLSearchParams({ locale })}`,
    faqResponseSchema,
    { signal: AbortSignal.timeout(timeoutMs) },
  );
  if (data.locale !== locale) {
    throw new ApiError({
      kind: 'validation',
      message: `FAQ answered for ${data.locale}, not for ${locale}`,
    });
  }
  return data;
}

/**
 * The questions that show in the language of the page, or the English ones while none does (AC9 of PCAR-152). They sit
 * in the cache of the web under the tag `info-pages` for 15 minutes. When the api fails, the web gives the last good
 * answer of that language for 60 seconds (NFR4); when it has never read it, `null`, which the page turns into an error
 * page and the sitemap into an error.
 */
export async function getFaq(locale: Locale): Promise<FaqResponse | null> {
  'use cache';
  cacheTag(INFO_PAGES_TAG);

  try {
    const data = await fetchFaq(locale);
    lastGoodFaqs.set(locale, data);
    cacheLife(ROUTES_FRESH_LIFE);
    return data;
  } catch (error) {
    const lastGood = lastGoodFaqs.get(locale);
    logger.warn('FAQ: the api failed, the web shows its last good questions or none', {
      locale,
      error: error instanceof Error ? error.message : String(error),
      hasLastGood: lastGood !== undefined,
    });
    cacheLife(ROUTES_FALLBACK_LIFE);
    return lastGood ?? null;
  }
}
