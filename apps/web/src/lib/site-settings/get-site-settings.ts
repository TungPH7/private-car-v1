import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';

import { siteDefaults } from '~/config/site-defaults';
import { httpGet } from '~/lib/http/client';
import { logger } from '~/lib/logger/app-logger';
import { type RevalidationTag } from '~/lib/site-settings/revalidation';
import { siteSettingsSchema, type SiteSettings } from '~/lib/site-settings/site-settings-schema';

/** The endpoint of the public site settings (API Contract "Cài đặt site" of the plan of PCAR-8, ADR-0006). */
export const SITE_SETTINGS_PATH = '/api/v1/site-settings';

/** How long a page waits for the api, with no retry while it renders (NFR6). */
export const SITE_SETTINGS_TIMEOUT_MS = 2000;

/** The tags the revalidation webhook refreshes (NFR12): the brand and the holiday theme come from this one entry. */
export const SITE_SETTINGS_TAGS = [
  'brand',
  'holiday-theme',
] as const satisfies readonly RevalidationTag[];

/** A good answer stays 15 minutes, the safety net when the webhook does not reach the web (NFR5). */
const FRESH_LIFE = { revalidate: 900 };
/** A fallback stays 60 seconds at most, so the page shows the real values soon after the api is back (NFR6). */
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

/**
 * The last settings the api gave, kept in the memory of this server so that a later error of the api does not take
 * them away (NFR6). One server per environment holds it (ADR-0002); it is the same for every visitor, never data of a
 * request.
 */
let lastGood: SiteSettings | undefined;

/** Reads the settings from the api, or throws an `ApiError` when it fails, is too slow, or answers a malformed body. */
export function fetchSiteSettings(
  timeoutMs: number = SITE_SETTINGS_TIMEOUT_MS,
): Promise<SiteSettings> {
  return httpGet(SITE_SETTINGS_PATH, siteSettingsSchema, {
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/**
 * The site settings of every page: brand name, holiday theme and contact channels (AC25, AC30). The pages never wait
 * for the api beyond the first read of each cache period (NFR3): the value sits in the cache of the web under the tags
 * `brand` and `holiday-theme`. When the api fails, the page renders with the last good settings, or with the defaults
 * of the web when there are none yet, and asks the api again after 60 seconds.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  'use cache';
  cacheTag(...SITE_SETTINGS_TAGS);

  try {
    const settings = await fetchSiteSettings();
    lastGood = settings;
    cacheLife(FRESH_LIFE);
    return settings;
  } catch (error) {
    logger.warn(
      'Site settings: the api failed, the web shows its last good settings or its defaults',
      {
        error: error instanceof Error ? error.message : String(error),
        hasLastGood: lastGood !== undefined,
      },
    );
    cacheLife(FALLBACK_LIFE);
    return lastGood ?? siteDefaults;
  }
}
