import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { type Locale } from '~/config/i18n';
import { ApiError, isApiError } from '~/lib/http/api-error';
import { httpGet } from '~/lib/http/client';
import { logger } from '~/lib/logger/app-logger';
import {
  LastGoodStore,
  ROUTE_PAGES_LAST_GOOD_MAX,
  ROUTES_FALLBACK_LIFE,
  ROUTES_FRESH_LIFE,
  ROUTES_TAG,
  ROUTES_TIMEOUT_MS,
} from '~/lib/routes/route-cache';
import {
  isTourSlug,
  type TourDetailResponse,
  tourDetailResponseSchema,
  TOURS_API_PATH,
} from '~/lib/tours/tour-schema';

const HTTP_NOT_FOUND = 404;

/**
 * The tour of a page: `found` with the response of the api, whose `tour.slug` differs from the slug of the URL when
 * that one is old (the page redirects, AC9), or `not-found`, for a 404 of the api or a slug of the wrong format.
 */
export type TourLookup =
  | { readonly status: 'found'; readonly data: TourDetailResponse }
  | { readonly status: 'not-found' };

const NOT_FOUND: TourLookup = { status: 'not-found' };

/**
 * The last good page of each `locale/slug`, kept in the memory of this server so that a later error of the api does not
 * take it away (NFR3). A store of its own, with the limit of the route pages, 2,000 pages; the oldest goes first. The
 * same for every visitor, never data of a request.
 */
const lastGoodPages = new LastGoodStore<TourDetailResponse>(ROUTE_PAGES_LAST_GOOD_MAX);

/**
 * Reads one tour from the api: `found`, or `not-found` when the api answers 404. Throws an `ApiError` when the api
 * fails otherwise, is too slow, or answers a malformed body or the tour of another language. The slug must have the
 * format of `isTourSlug()`, which `getTour()` checks first.
 */
export async function fetchTour(
  locale: Locale,
  slug: string,
  timeoutMs: number = ROUTES_TIMEOUT_MS,
): Promise<TourLookup> {
  const query = new URLSearchParams({ locale });
  let data: TourDetailResponse;
  try {
    data = await httpGet(
      `${TOURS_API_PATH}/${encodeURIComponent(slug)}?${query}`,
      tourDetailResponseSchema,
      { signal: AbortSignal.timeout(timeoutMs) },
    );
  } catch (error) {
    if (isApiError(error) && error.kind === 'http' && error.status === HTTP_NOT_FOUND) {
      return NOT_FOUND;
    }
    throw error;
  }
  if (data.locale !== locale) {
    throw new ApiError({
      kind: 'validation',
      message: `Tour answered for locale ${data.locale}, not ${locale}`,
    });
  }
  return { status: 'found', data };
}

/** The cached read of a slug of the right format; see `getTour()`. */
async function readTour(locale: Locale, slug: string): Promise<TourLookup | null> {
  'use cache';
  cacheTag(ROUTES_TAG);

  const key = `${locale}/${slug}`;
  try {
    const lookup = await fetchTour(locale, slug);
    if (lookup.status === 'found') lastGoodPages.set(key, lookup.data);
    else lastGoodPages.delete(key);
    cacheLife(ROUTES_FRESH_LIFE);
    return lookup;
  } catch (error) {
    const lastGood = lastGoodPages.get(key);
    logger.warn('Tour page: the api failed, the web shows its last good page or none', {
      locale,
      slug,
      error: error instanceof Error ? error.message : String(error),
      hasLastGood: lastGood !== undefined,
    });
    cacheLife(ROUTES_FALLBACK_LIFE);
    return lastGood === undefined ? null : { status: 'found', data: lastGood };
  }
}

/**
 * The day trip of the page `/{locale}/day-trips/{slug}` (section "Dữ liệu tour trên web" of the plan of Epic PCAR-104,
 * NFR1). The value sits in the cache of the web under the tag `routes` for 15 minutes. A slug of the wrong format is
 * `not-found` at once: it never reaches the api, nor takes a place in the cache. When the api fails, the web gives the
 * last good page of that language and slug for 60 seconds (NFR3); when it has never read it, `null`, which the page
 * turns into an error page.
 */
export async function getTour(locale: Locale, slug: string): Promise<TourLookup | null> {
  if (!isTourSlug(slug)) return NOT_FOUND;
  return readTour(locale, slug);
}
