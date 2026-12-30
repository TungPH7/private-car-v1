import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { type Locale, locales } from '~/config/i18n';
import {
  FLEET_TAG,
  VEHICLE_TYPES_API_PATH,
  type VehicleTypeListResponse,
  vehicleTypeListResponseSchema,
} from '~/lib/fleet/vehicle-type-schema';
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
 * take it away (NFR5 of PCAR-154). The same for every visitor, never data of a request.
 */
const lastGoodLists = new LastGoodStore<VehicleTypeListResponse>(locales.length);

/**
 * Reads the vehicle types from the api in a language, or throws an `ApiError` when the api fails, is too slow, or
 * answers a malformed body or another language.
 */
export async function fetchVehicleTypes(
  locale: Locale,
  timeoutMs: number = ROUTES_TIMEOUT_MS,
): Promise<VehicleTypeListResponse> {
  const list = await httpGet(
    `${VEHICLE_TYPES_API_PATH}?${new URLSearchParams({ locale })}`,
    vehicleTypeListResponseSchema,
    { signal: AbortSignal.timeout(timeoutMs) },
  );
  if (list.locale !== locale) {
    throw new ApiError({
      kind: 'validation',
      message: `Vehicle types answered for locale ${list.locale}, not ${locale}`,
    });
  }
  return list;
}

/**
 * The vehicle types in a language, in the order of the api, for the page of the cars (USR-FLT01). They sit in the cache
 * of the web under the tag `fleet` for 15 minutes (NFR4). When the api fails, the web gives the last good answer of the
 * language for 60 seconds (NFR5); when it has never read one, `null`, which the page turns into an error page.
 */
export async function getVehicleTypes(locale: Locale): Promise<VehicleTypeListResponse | null> {
  'use cache';
  cacheTag(FLEET_TAG);

  try {
    const list = await fetchVehicleTypes(locale);
    lastGoodLists.set(locale, list);
    cacheLife(ROUTES_FRESH_LIFE);
    return list;
  } catch (error) {
    const lastGood = lastGoodLists.get(locale);
    logger.warn('Vehicle types: the api failed, the web shows its last good ones or none', {
      locale,
      error: error instanceof Error ? error.message : String(error),
      hasLastGood: lastGood !== undefined,
    });
    cacheLife(ROUTES_FALLBACK_LIFE);
    return lastGood ?? null;
  }
}
