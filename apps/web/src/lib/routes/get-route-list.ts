import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { type Locale } from '~/config/i18n';
import { ApiError } from '~/lib/http/api-error';
import { httpGet } from '~/lib/http/client';
import { logger } from '~/lib/logger/app-logger';
import {
  ROUTES_FALLBACK_LIFE,
  ROUTES_FRESH_LIFE,
  ROUTES_TAG,
  ROUTES_TIMEOUT_MS,
} from '~/lib/routes/route-cache';
import { type RouteListResponse, routeListResponseSchema } from '~/lib/routes/route-schema';

/** The endpoint of the visible routes of a language (API Contract "Tuyến công khai" of the plan of PCAR-52). */
export const ROUTE_LIST_PATH = '/api/v1/routes';

/**
 * The last good list of each language, kept in the memory of this server so that a later error of the api does not
 * take it away (NFR3). Six languages at most; the same for every visitor, never data of a request.
 */
const lastGoodLists = new Map<Locale, RouteListResponse>();

/**
 * Reads the routes of a language from the api, or throws an `ApiError` when it fails, is too slow, or answers a
 * malformed body or the list of another language.
 */
export async function fetchRouteList(
  locale: Locale,
  timeoutMs: number = ROUTES_TIMEOUT_MS,
): Promise<RouteListResponse> {
  const query = new URLSearchParams({ locale });
  const list = await httpGet(`${ROUTE_LIST_PATH}?${query}`, routeListResponseSchema, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (list.locale !== locale) {
    throw new ApiError({
      kind: 'validation',
      message: `Route list answered for locale ${list.locale}, not ${locale}`,
    });
  }
  return list;
}

/**
 * The visible routes of a language, in the order of the admin, with the exchange rate (NFR1): the list of routes, the
 * footer, the message bar, the language switcher and the sitemap read it. The value sits in the cache of the web under
 * the tag `routes` for 15 minutes. When the api fails, the web gives the last good list of the language for 60 seconds
 * (AC22, NFR3); when it has never read one, `null`, which the list of routes and the sitemap turn into an error page and
 * the other pages into no route.
 */
export async function getRouteList(locale: Locale): Promise<RouteListResponse | null> {
  'use cache';
  cacheTag(ROUTES_TAG);

  try {
    const list = await fetchRouteList(locale);
    lastGoodLists.set(locale, list);
    cacheLife(ROUTES_FRESH_LIFE);
    return list;
  } catch (error) {
    const lastGood = lastGoodLists.get(locale);
    logger.warn('Route list: the api failed, the web shows its last good list or none', {
      locale,
      error: error instanceof Error ? error.message : String(error),
      hasLastGood: lastGood !== undefined,
    });
    cacheLife(ROUTES_FALLBACK_LIFE);
    return lastGood ?? null;
  }
}
