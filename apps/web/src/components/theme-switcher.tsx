'use client';

import { type ComponentType, type SVGProps } from 'react';

import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

import { DeviceIcon, MoonIcon, SunIcon } from '~/components/theme-icons';
import { useHydrated } from '~/components/use-hydrated';
import { THEME_CHOICES, type ThemeChoice } from '~/config/theme';

const ICONS: Record<ThemeChoice, ComponentType<SVGProps<SVGSVGElement>>> = {
  light: SunIcon,
  dark: MoonIcon,
  system: DeviceIcon,
};

/**
 * The theme switch (USR-HOME01.20 of PCAR-8): Light, Dark and Same as device in an `ld-seg`, in the footer and, with
 * its own item, in the mobile menu. A pick applies at once and stays in localStorage, so a reload or another page keeps
 * it (AC19); the script of next-themes paints it from the first frame (AC18).
 *
 * The server does not know the choice, which lives in the browser: the HTML of the server has no button pressed, and
 * the stored one is pressed right after hydration. Pressing it on the server's first render would make the HTML of the
 * server and the client differ on every button.
 */
export function ThemeSwitcher() {
  const t = useTranslations('Theme');
  const { theme, setTheme } = useTheme();
  const hydrated = useHydrated();

  return (
    <div className="ld-seg" role="group" aria-label={t('label')}>
      {THEME_CHOICES.map((choice) => {
        const Icon = ICONS[choice];
        return (
          <button
            key={choice}
            type="button"
            className="ld-seg__btn"
            aria-label={t(choice)}
            aria-pressed={hydrated && theme === choice}
            onClick={() => {
              setTheme(choice);
            }}
          >
            <Icon />
          </button>
        );
      })}
    </div>
  );
}
