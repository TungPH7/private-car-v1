import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { type Locale, locales } from '~/config/i18n';
import { ApiError } from '~/lib/http/api-error';
import { httpGet } from '~/lib/http/client';
import {
  INFO_PAGES_API_PATH,
  INFO_PAGES_TAG,
  type InfoPageCode,
  infoPageCodes,
  type InfoPageResponse,
  infoPageResponseSchema,
} from '~/lib/info-pages/info-page-schema';
import { logger } from '~/lib/logger/app-logger';
import {
  LastGoodStore,
  ROUTES_FALLBACK_LIFE,
  ROUTES_FRESH_LIFE,
  ROUTES_TIMEOUT_MS,
} from '~/lib/routes/route-cache';

/**
 * The last good answer of each page in each language, kept in the memory of this server so that a later error of the api
 * does not take it away (NFR4 of PCAR-152). The same for every visitor, never data of a request.
 */
const lastGoodPages = new LastGoodStore<InfoPageResponse>(infoPageCodes.length * locales.length);

/**
 * Reads one information page from the api in a language, or throws an `ApiError` when the api fails, is too slow, or
 * answers a malformed body or another page.
 */
export async function fetchInfoPage(
  page: InfoPageCode,
  locale: Locale,
  timeoutMs: number = ROUTES_TIMEOUT_MS,
): Promise<InfoPageResponse> {
  const data = await httpGet(
    `${INFO_PAGES_API_PATH}/${page}?${new URLSearchParams({ locale })}`,
    infoPageResponseSchema,
    { signal: AbortSignal.timeout(timeoutMs) },
  );
  if (data.page !== page || data.locale !== locale) {
    throw new ApiError({
      kind: 'validation',
      message: `Information page answered ${data.page} for ${data.locale}, not ${page} for ${locale}`,
    });
  }
  return data;
}

/**
 * The text of an information page in the language of the web page, or in English while the admin has none in that
 * language (AC5 of PCAR-152). It sits in the cache of the web under the tag `info-pages` for 15 minutes. When the api
 * fails, the web gives the last good answer of that page and language for 60 seconds (NFR4); when it has never read it,
 * `null`, which the page turns into an error page and the sitemap into an error.
 */
export async function getInfoPage(
  page: InfoPageCode,
  locale: Locale,
): Promise<InfoPageResponse | null> {
  'use cache';
  cacheTag(INFO_PAGES_TAG);

  const key = `${page}/${locale}`;
  try {
    const data = await fetchInfoPage(page, locale);
    lastGoodPages.set(key, data);
    cacheLife(ROUTES_FRESH_LIFE);
    return data;
  } catch (error) {
    const lastGood = lastGoodPages.get(key);
    logger.warn('Information page: the api failed, the web shows its last good text or none', {
      page,
      locale,
      error: error instanceof Error ? error.message : String(error),
      hasLastGood: lastGood !== undefined,
    });
    cacheLife(ROUTES_FALLBACK_LIFE);
    return lastGood ?? null;
  }
}
