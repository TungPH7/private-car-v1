/**
 * The holiday themes the web has tokens for: one pair of `[data-holiday]` blocks in `src/styles/tokens.css` each, as
 * `docs/design-system/web.md` describes (ADR-0003). A theme code the api sends that is not here renders as `default`
 * (API Contract "Cài đặt site" of the plan of PCAR-8).
 */
export const holidayThemes = ['default', 'christmas'] as const;
export type HolidayTheme = (typeof holidayThemes)[number];
export const defaultHolidayTheme: HolidayTheme = 'default';

/** Type guard: narrows a theme code from the api to a theme the web can render. */
export function isHolidayTheme(value: string): value is HolidayTheme {
  return (holidayThemes as readonly string[]).includes(value);
}
