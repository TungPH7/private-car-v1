import { queryOptions, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { type HolidayThemeCode, toHolidayThemeCode } from '@/config/holiday-themes';
import { api } from '@/lib/api/api';
import { API_ENDPOINTS } from '@/lib/api/endpoints';

// GET /api/v1/site-settings (API Contract "Cài đặt site" of docs/specs/PCAR-8/plan.md): public, no token. The admin
// reads the brand name for the wordmark of its sidebar (ADM-SET01.2) and the holiday theme for `data-holiday` on <html>
// (ADR-0003). The contact channels are for the web only, so the schema leaves them out and zod drops them.

/** The brand the wordmark shows until the api answers, or when it fails: the brand of the seed of the api. */
export const DEFAULT_BRAND_NAME = 'Lantern Drivers';

const BRAND_NAME_MAX_LENGTH = 60;

export const siteSettingsSchema = z.object({
  brandName: z.string().trim().min(1).max(BRAND_NAME_MAX_LENGTH),
  /** The code of the holiday theme in use, such as "default" or "christmas". */
  holidayTheme: z.string(),
  /** The last change of the theme or of the settings, ISO-8601 UTC. */
  updatedAt: z.string(),
});
export type SiteSettings = z.infer<typeof siteSettingsSchema>;

export const siteSettingsKeys = {
  all: ['site-settings'] as const,
};

/** How long the admin keeps the settings before it asks again: the api answers with Cache-Control: no-cache. */
const SITE_SETTINGS_STALE_MS = 5 * 60_000;

export function getSiteSettings(): Promise<SiteSettings> {
  return api.get(API_ENDPOINTS.siteSettings, { schema: siteSettingsSchema });
}

export function siteSettingsQueryOptions() {
  return queryOptions({
    queryKey: siteSettingsKeys.all,
    queryFn: getSiteSettings,
    staleTime: SITE_SETTINGS_STALE_MS,
    // The wordmark falls back to the default brand: an error of the api is no news for the user.
    meta: { skipGlobalError: true },
  });
}

/** The brand name of the wordmark: the one of the api, or the default one while it loads or when it fails. */
export function useBrandName(): string {
  const { data } = useQuery(siteSettingsQueryOptions());
  return data?.brandName ?? DEFAULT_BRAND_NAME;
}

/**
 * The holiday theme of the admin: the one of the api when the admin has its tokens, Default while it loads, when it
 * fails, or for a code the admin does not know (API Contract "Cài đặt site").
 */
export function useHolidayTheme(): HolidayThemeCode {
  const { data } = useQuery(siteSettingsQueryOptions());
  return toHolidayThemeCode(data?.holidayTheme);
}
