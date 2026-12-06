import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { renderWithProviders, screen, waitFor } from '~/testing/render';

import { ThemeProvider } from './theme-provider';
import { ThemeSwitcher } from './theme-switcher';

// The theme of the web with the real next-themes (ADR-0003): `data-mode` on <html> follows the device until the visitor
// picks a theme, and the choice lives in localStorage, never in a cookie (AC18, AC19, NFR20). The first frame, before
// any React code runs, is the job of the script of next-themes, which only a browser runs: e2e/theme.spec.ts.

const STORAGE_KEY = 'theme';
let deviceIsDark = false;

/** The `prefers-color-scheme` of the device, as jsdom has no matchMedia. */
function emulateDevice(dark: boolean) {
  deviceIsDark = dark;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' && deviceIsDark,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

function renderPage() {
  return renderWithProviders(
    <ThemeProvider>
      <ThemeSwitcher />
    </ThemeProvider>,
  );
}

describe('<ThemeProvider />', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-mode');
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('AC18 follows a dark device when the visitor has chosen nothing', async () => {
    emulateDevice(true);
    renderPage();

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-mode', 'dark');
    });
    expect(screen.getByRole('button', { name: 'Same as device', pressed: true })).toBeVisible();
  });

  it('AC18 follows a light device when the visitor has chosen nothing', async () => {
    emulateDevice(false);
    renderPage();

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-mode', 'light');
    });
  });

  it('AC19 keeps the choice of the visitor over the device', async () => {
    emulateDevice(true);
    localStorage.setItem(STORAGE_KEY, 'light');
    renderPage();

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-mode', 'light');
    });
    expect(screen.getByRole('button', { name: 'Light', pressed: true })).toBeVisible();
  });

  it('AC19 stores a new choice in localStorage and applies it at once, with no cookie (NFR20)', async () => {
    emulateDevice(false);
    const { user } = renderPage();

    await user.click(screen.getByRole('button', { name: 'Dark' }));

    expect(document.documentElement).toHaveAttribute('data-mode', 'dark');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark');
    expect(document.cookie).toBe('');
  });
});
