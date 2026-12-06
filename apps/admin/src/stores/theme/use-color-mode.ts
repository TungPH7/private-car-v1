import { useSyncExternalStore } from 'react';

import { type ColorMode, DARK_SCHEME_QUERY, resolveColorMode } from '@/stores/theme/color-mode';
import { useTheme } from '@/stores/theme/use-theme';

function subscribeToColorScheme(onChange: () => void): () => void {
  const query = window.matchMedia(DARK_SCHEME_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function prefersDarkScheme(): boolean {
  return window.matchMedia(DARK_SCHEME_QUERY).matches;
}

// The colour mode in effect: the admin's choice, or the device's colour scheme while the admin has chosen none. It
// re-renders when either changes (useSyncExternalStore keeps the media query subscription tear-free).
export function useColorMode(): ColorMode {
  const { theme } = useTheme();
  const prefersDark = useSyncExternalStore(subscribeToColorScheme, prefersDarkScheme);
  return resolveColorMode(theme, prefersDark);
}
