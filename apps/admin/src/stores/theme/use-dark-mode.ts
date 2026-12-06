import { COLOR_MODE } from '@/stores/theme/color-mode';
import { useColorMode } from '@/stores/theme/use-color-mode';
import { useTheme } from '@/stores/theme/use-theme';

export interface UseDarkModeResult {
  /** Whether the admin shows dark now: the choice of the admin, or the colour scheme of the device without one. */
  isDark: boolean;
  /** Switches to the other mode and keeps it as the choice of the admin, which the store persists (AC20). */
  toggle: () => void;
}

// The "Dark mode" switch of the sidebar (ADM-SET01.7). It toggles what the admin sees, not the stored value: on a
// dark device with no choice yet, the first toggle gives light.
export function useDarkMode(): UseDarkModeResult {
  const isDark = useColorMode() === COLOR_MODE.dark;
  const { setTheme } = useTheme();
  return {
    isDark,
    toggle: () => setTheme(isDark ? COLOR_MODE.light : COLOR_MODE.dark),
  };
}
