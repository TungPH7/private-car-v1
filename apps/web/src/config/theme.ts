/**
 * The light and dark theme of the web (ADR-0003, AC18, AC19 of PCAR-8): the one place that names the choices of the
 * visitor, the attribute next-themes sets on `<html>` for tokens.css, and the localStorage key that keeps the choice.
 * The choice stays in the browser, never in a cookie (NFR20).
 */

/** The choices of the theme switch, in the order of the design: Light, Dark, Same as device. */
export const THEME_CHOICES = ['light', 'dark', 'system'] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number];

/** The choice that follows the theme of the device: Same as device. */
export const SYSTEM_THEME_CHOICE: ThemeChoice = 'system';

/** The choice of a visitor who has chosen nothing: the theme of the device. */
export const DEFAULT_THEME_CHOICE: ThemeChoice = SYSTEM_THEME_CHOICE;

/** The modes a page shows, the values of `data-mode` and of `color-scheme`: light first, then dark. */
export const THEME_MODES = ['light', 'dark'] as const;

/** The attribute on `<html>` the four theme blocks of tokens.css read, with `data-holiday`. */
export const THEME_ATTRIBUTE = 'data-mode';

/** The localStorage key of the choice. */
export const THEME_STORAGE_KEY = 'theme';
