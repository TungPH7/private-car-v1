import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { type HolidayThemeCode, isHolidayThemeCode } from '@/config/holiday-themes';
import {
  siteSettingsKeys,
  type SiteSettings,
} from '@/features/site-settings/api/get-site-settings';
import { api } from '@/lib/api/api';
import { API_ENDPOINTS } from '@/lib/api/endpoints';

// The holiday theme of the site (API Contract "Theme dịp lễ" of docs/specs/PCAR-8/plan.md):
// - GET /api/v1/holiday-themes, public: the catalog by position, exactly one theme active;
// - PUT /api/v1/site-settings/holiday-theme, with the permission holiday-theme:update: changes the theme in use.
// zod checks both answers at the boundary. The admin leaves out a theme it has no tokens for (src/config/holiday-themes.ts).

/** The groups of ADM-SET01.14, .15: "Quanh năm" (year round) and "Dịp lễ" (holiday). */
export const HOLIDAY_THEME_GROUP = {
  yearRound: 'YEAR_ROUND',
  holiday: 'HOLIDAY',
} as const;

export type HolidayThemeGroup = (typeof HOLIDAY_THEME_GROUP)[keyof typeof HOLIDAY_THEME_GROUP];

const holidayThemeResponseSchema = z.object({
  code: z.string(),
  group: z.enum([HOLIDAY_THEME_GROUP.yearRound, HOLIDAY_THEME_GROUP.holiday]),
  position: z.number().int(),
  active: z.boolean(),
});

export interface HolidayTheme {
  code: HolidayThemeCode;
  group: HolidayThemeGroup;
  position: number;
  /** The theme the web and the admin use now. */
  active: boolean;
}

function isKnownTheme(theme: z.infer<typeof holidayThemeResponseSchema>): theme is HolidayTheme {
  return isHolidayThemeCode(theme.code);
}

const holidayThemesSchema = z
  .array(holidayThemeResponseSchema)
  // filter() gives a new array, so sort() orders it in place without touching the parsed input.
  .transform((themes) =>
    themes.filter(isKnownTheme).sort((first, second) => first.position - second.position),
  );

const holidayThemeSelectionSchema = z.object({
  code: z.string(),
  /** When the theme was saved, ISO-8601 UTC: the save status line shows it as HH:mm of the device. */
  changedAt: z.iso.datetime({ offset: true }),
});
export type HolidayThemeSelection = z.infer<typeof holidayThemeSelectionSchema>;

export const holidayThemesKeys = {
  all: ['holiday-themes'] as const,
};

export function getHolidayThemes(): Promise<HolidayTheme[]> {
  return api.get(API_ENDPOINTS.holidayThemes, { schema: holidayThemesSchema });
}

export function selectHolidayTheme(code: HolidayThemeCode): Promise<HolidayThemeSelection> {
  return api.put(
    API_ENDPOINTS.holidayThemeSelection,
    { code },
    { schema: holidayThemeSelectionSchema },
  );
}

export function holidayThemesQueryOptions() {
  return queryOptions({
    queryKey: holidayThemesKeys.all,
    queryFn: getHolidayThemes,
    // The page shows its own message when the catalog does not load.
    meta: { skipGlobalError: true },
  });
}

export function useHolidayThemes() {
  return useQuery(holidayThemesQueryOptions());
}

/**
 * Saves the theme to use (ADM-SET01.16). Once saved, "in use" moves to it and the cached site settings take it, so
 * `data-holiday` of the admin changes at once (AC22); with no settings in the cache, the admin asks the api for them
 * again. A refusal leaves both as they were.
 */
export function useApplyHolidayTheme() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: selectHolidayTheme,
    // The page shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: ({ changedAt }, code) => {
      queryClient.setQueryData<HolidayTheme[]>(holidayThemesKeys.all, (themes) =>
        themes?.map((theme) => ({ ...theme, active: theme.code === code })),
      );
      const settings = queryClient.getQueryData<SiteSettings>(siteSettingsKeys.all);
      if (settings) {
        queryClient.setQueryData<SiteSettings>(siteSettingsKeys.all, {
          ...settings,
          holidayTheme: code,
          updatedAt: changedAt,
        });
      } else {
        void queryClient.invalidateQueries({ queryKey: siteSettingsKeys.all });
      }
    },
  });
}
