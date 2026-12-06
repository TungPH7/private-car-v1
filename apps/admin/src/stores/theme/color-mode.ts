import { type Theme } from '@/stores/theme/theme-slice';

// The value of `data-mode` on <html> that tokens.css reads (ADR-0003): the theme the admin chose, with `system`
// resolved against the colour scheme of the device.
export const COLOR_MODE = {
  light: 'light',
  dark: 'dark',
} as const;
export type ColorMode = (typeof COLOR_MODE)[keyof typeof COLOR_MODE];

export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export function resolveColorMode(theme: Theme, prefersDark: boolean): ColorMode {
  if (theme === 'system') return prefersDark ? COLOR_MODE.dark : COLOR_MODE.light;
  return theme;
}
