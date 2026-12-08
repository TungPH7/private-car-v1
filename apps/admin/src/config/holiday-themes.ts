/**
 * The holiday themes the admin can show: those with tokens in src/styles/tokens.css (Default on :root, each other one
 * in a `[data-holiday='<code>']` block), strings in the locales and a preview on the Holiday theme page (ADM-SET01).
 * The api owns the catalog; a code of the api missing here has no look in the admin, so the admin does not show it
 * (API Contract "Cài đặt site" of docs/specs/PCAR-8/plan.md). A new theme adds its code here with its tokens.
 */
export const HOLIDAY_THEME = {
  default: 'default',
  christmas: 'christmas',
} as const;

export type HolidayThemeCode = (typeof HOLIDAY_THEME)[keyof typeof HOLIDAY_THEME];

/** In the order of the catalog of the api, Default first. */
export const HOLIDAY_THEME_CODES: readonly HolidayThemeCode[] = Object.values(HOLIDAY_THEME);

/** The theme of index.html, and of the admin while the api has not told it another one. */
export const DEFAULT_HOLIDAY_THEME: HolidayThemeCode = HOLIDAY_THEME.default;

export function isHolidayThemeCode(code: string): code is HolidayThemeCode {
  return (HOLIDAY_THEME_CODES as readonly string[]).includes(code);
}

/** The code itself when the admin knows it, Default otherwise. */
export function toHolidayThemeCode(code: string | undefined): HolidayThemeCode {
  return code !== undefined && isHolidayThemeCode(code) ? code : DEFAULT_HOLIDAY_THEME;
}
