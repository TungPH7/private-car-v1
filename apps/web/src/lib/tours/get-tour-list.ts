import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { type Locale, locales } from '~/config/i18n';
import { ApiError } from '~/lib/http/api-error';
import { httpGet } from '~/lib/http/client';
import { logger } from '~/lib/logger/app-logger';
import {
  LastGoodStore,
  ROUTES_FALLBACK_LIFE,
  ROUTES_FRESH_LIFE,
  ROUTES_TAG,
  ROUTES_TIMEOUT_MS,
} from '~/lib/routes/route-cache';
import {
  TOURS_API_PATH,
  type TourListResponse,
  tourListResponseSchema,
} from '~/lib/tours/tour-schema';

/**
 * The last good list of each language, kept in the memory of this server so that a later error of the api does not
 * take it away (NFR3). Six languages at most; the same for every visitor, never data of a request.
 */
const lastGoodLists = new LastGoodStore<TourListResponse>(locales.length);

/**
 * Reads the day trips of a language from the api, or throws an `ApiError` when it fails, is too slow, or answers a
 * malformed body or the list of another language.
 */
export async function fetchTourList(
  locale: Locale,
  timeoutMs: number = ROUTES_TIMEOUT_MS,
): Promise<TourListResponse> {
  const query = new URLSearchParams({ locale });
  const list = await httpGet(`${TOURS_API_PATH}?${query}`, tourListResponseSchema, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (list.locale !== locale) {
    throw new ApiError({
      kind: 'validation',
      message: `Tour list answered for locale ${list.locale}, not ${locale}`,
    });
  }
  return list;
}

/**
 * The visible day trips of a language, in the order of the admin, with the exchange rate (section "Dữ liệu tour trên
 * web" of the plan of Epic PCAR-104, NFR1): the list of day trips and the sitemap read it, and later the footer and the
 * block "More day trips from {city}". The value sits in the cache of the web under the tag `routes`, the one the api
 * sends when a tour, the order of the tours, a place or the exchange rate changes, for 15 minutes. When the api fails,
 * the web gives the last good list of the language for 60 seconds (NFR3); when it has never read one, `null`, which the
 * list of day trips and the sitemap turn into an error page, and the other pages into no tour.
 */
export async function getTourList(locale: Locale): Promise<TourListResponse | null> {
  'use cache';
  cacheTag(ROUTES_TAG);

  try {
    const list = await fetchTourList(locale);
    lastGoodLists.set(locale, list);
    cacheLife(ROUTES_FRESH_LIFE);
    return list;
  } catch (error) {
    const lastGood = lastGoodLists.get(locale);
    logger.warn('Tour list: the api failed, the web shows its last good list or none', {
      locale,
      error: error instanceof Error ? error.message : String(error),
      hasLastGood: lastGood !== undefined,
    });
    cacheLife(ROUTES_FALLBACK_LIFE);
    return lastGood ?? null;
  }
}
