import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { httpGet } from '~/lib/http/client';
import { logger } from '~/lib/logger/app-logger';
import {
  ROUTES_FALLBACK_LIFE,
  ROUTES_FRESH_LIFE,
  ROUTES_TAG,
  ROUTES_TIMEOUT_MS,
} from '~/lib/routes/route-cache';
import {
  HOURLY_PACKAGES_API_PATH,
  type HourlyPackagesResponse,
  hourlyPackagesResponseSchema,
} from '~/lib/tours/tour-schema';

/**
 * The last packages the api gave, kept in the memory of this server so that a later error of the api does not take them
 * away (NFR3). The same for every visitor and every language, never data of a request.
 */
let lastGood: HourlyPackagesResponse | undefined;

/** Reads the hourly packages from the api, or throws an `ApiError` when it fails, is too slow, or answers a malformed body. */
export function fetchHourlyPackages(
  timeoutMs: number = ROUTES_TIMEOUT_MS,
): Promise<HourlyPackagesResponse> {
  return httpGet(HOURLY_PACKAGES_API_PATH, hourlyPackagesResponseSchema, {
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/**
 * The hourly packages in the order of the admin, with the exchange rate (section "Dữ liệu tour trên web" of the plan of
 * Epic PCAR-104, NFR1): the page of the hourly car hire, its link on the list of day trips and the sitemap read them.
 * They sit in the cache of the web under the tag `routes`, the one the api sends when the packages or the exchange rate
 * change, for 15 minutes. When the api fails, the web gives the last good packages for 60 seconds (NFR3); when it has
 * never read any, `null`, which is not "no package": the page and the sitemap turn it into an error, and the list of day
 * trips into no link.
 */
export async function getHourlyPackages(): Promise<HourlyPackagesResponse | null> {
  'use cache';
  cacheTag(ROUTES_TAG);

  try {
    const packages = await fetchHourlyPackages();
    lastGood = packages;
    cacheLife(ROUTES_FRESH_LIFE);
    return packages;
  } catch (error) {
    logger.warn('Hourly packages: the api failed, the web shows its last good ones or none', {
      error: error instanceof Error ? error.message : String(error),
      hasLastGood: lastGood !== undefined,
    });
    cacheLife(ROUTES_FALLBACK_LIFE);
    return lastGood ?? null;
  }
}
