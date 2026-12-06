'use client';

import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

import { MoonIcon, SunIcon } from '~/components/theme-icons';
import { useHydrated } from '~/components/use-hydrated';

import styles from './theme-toggle.module.css';

interface ThemeToggleProps {
  /** A class of the parent, such as the one of the header that hides the button under 900 px. */
  className?: string | undefined;
}

/**
 * The theme button of the header (USR-HOME01.4 of PCAR-8): a round ghost icon button that switches between Light and
 * Dark from the theme the page shows, applies it at once and stores it as the theme switch does (AC19). Back to Same as
 * device is in the theme switch of the footer and the mobile menu.
 *
 * The icon follows `data-mode` in CSS (theme-toggle.module.css): the moon while the page is light, the sun while it is
 * dark, right from the first frame, since the script of next-themes sets the attribute before it. The name needs the
 * theme next-themes reads in the browser, so it says "Switch to dark mode" in the HTML of the server and follows the
 * theme from hydration on, when the button starts to respond.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const t = useTranslations('Theme');
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const isDark = hydrated && resolvedTheme === 'dark';

  return (
    <button
      type="button"
      className={['ld-iconbtn', 'ld-iconbtn--ghost', className].filter(Boolean).join(' ')}
      aria-label={t(isDark ? 'switchToLight' : 'switchToDark')}
      onClick={() => {
        setTheme(isDark ? 'light' : 'dark');
      }}
    >
      <MoonIcon className={styles.moon} />
      <SunIcon className={styles.sun} />
    </button>
  );
}
