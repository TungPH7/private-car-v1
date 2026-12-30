import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { type Locale, locales } from '~/config/i18n';
import {
  type DriverListResponse,
  driverListResponseSchema,
  DRIVERS_API_PATH,
} from '~/lib/fleet/driver-schema';
import { FLEET_TAG } from '~/lib/fleet/vehicle-type-schema';
import { ApiError } from '~/lib/http/api-error';
import { httpGet } from '~/lib/http/client';
import { logger } from '~/lib/logger/app-logger';
import {
  LastGoodStore,
  ROUTES_FALLBACK_LIFE,
  ROUTES_FRESH_LIFE,
  ROUTES_TIMEOUT_MS,
} from '~/lib/routes/route-cache';

/**
 * The last good answer of each language, kept in the memory of this server so that a later error of the api does not
 * take it away (NFR5 of PCAR-154). Public data, the same for every visitor.
 */
const lastGoodLists = new LastGoodStore<DriverListResponse>(locales.length);

/**
 * Keeps the newest answer of the api, and forgets the one of every other language that names a driver this one no longer
 * has. The same drivers show in every language, so such an answer is out of date: a language nobody has read since the
 * driver was hidden must not bring the name back when the api fails (AC17).
 */
function keepLastGood(list: DriverListResponse): void {
  const shown = new Set(list.drivers.map(({ id }) => id));
  for (const locale of locales) {
    const other = lastGoodLists.get(locale);
    if (other?.drivers.some(({ id }) => !shown.has(id))) lastGoodLists.delete(locale);
  }
  lastGoodLists.set(list.locale, list);
}

/**
 * Reads the drivers from the api in a language, or throws an `ApiError` when the api fails, is too slow, or answers a
 * malformed body or another language.
 */
export async function fetchDrivers(
  locale: Locale,
  timeoutMs: number = ROUTES_TIMEOUT_MS,
): Promise<DriverListResponse> {
  const list = await httpGet(
    `${DRIVERS_API_PATH}?${new URLSearchParams({ locale })}`,
    driverListResponseSchema,
    { signal: AbortSignal.timeout(timeoutMs) },
  );
  if (list.locale !== locale) {
    throw new ApiError({
      kind: 'validation',
      message: `Drivers answered for locale ${list.locale}, not ${locale}`,
    });
  }
  return list;
}

/**
 * The drivers who show, in the order of the admin, for the page of the drivers (USR-FLT02) and the band of the page of
 * the cars (USR-FLT01.9). They sit in the cache of the web under the tag `fleet` for 15 minutes (NFR4). When the api
 * fails, the web gives the last good answer of the language for 60 seconds (NFR5); when it has none, `null`, which is
 * not an empty list: the page of the drivers turns it into an error page, not into its page with no driver (AC8).
 */
export async function getDrivers(locale: Locale): Promise<DriverListResponse | null> {
  'use cache';
  cacheTag(FLEET_TAG);

  try {
    const list = await fetchDrivers(locale);
    keepLastGood(list);
    cacheLife(ROUTES_FRESH_LIFE);
    return list;
  } catch (error) {
    const lastGood = lastGoodLists.get(locale);
    logger.warn('Drivers: the api failed, the web shows its last good ones or none', {
      locale,
      error: error instanceof Error ? error.message : String(error),
      hasLastGood: lastGood !== undefined,
    });
    cacheLife(ROUTES_FALLBACK_LIFE);
    return lastGood ?? null;
  }
}
