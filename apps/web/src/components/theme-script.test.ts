import { runInNewContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { THEME_ATTRIBUTE, THEME_STORAGE_KEY } from '~/config/theme';

import { applyStoredTheme, THEME_SCRIPT, THEME_SCRIPT_ARGUMENTS } from './theme-script';

// The script that sets the theme of the page before its first frame (AC18, AC19 of PCAR-8), for the documents where the
// script of next-themes never reaches the browser, such as the error document Next sends for the 404 page.

/** The `prefers-color-scheme` of the device, as jsdom has no matchMedia. */
function emulateDevice(dark: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: query === '(prefers-color-scheme: dark)' && dark }),
  });
}

const root = document.documentElement;

describe('applyStoredTheme', () => {
  beforeEach(() => {
    localStorage.clear();
    root.removeAttribute(THEME_ATTRIBUTE);
    root.style.removeProperty('color-scheme');
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('AC18 sets the dark mode and colour scheme of a dark device when the visitor has chosen nothing', () => {
    emulateDevice(true);

    applyStoredTheme(...THEME_SCRIPT_ARGUMENTS);

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
    expect(root.style.colorScheme).toBe('dark');
  });

  it('AC18 sets the light mode of a light device when the visitor has chosen nothing', () => {
    emulateDevice(false);

    applyStoredTheme(...THEME_SCRIPT_ARGUMENTS);

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'light');
    expect(root.style.colorScheme).toBe('light');
  });

  it('AC19 sets the stored choice over the theme of the device', () => {
    emulateDevice(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    applyStoredTheme(...THEME_SCRIPT_ARGUMENTS);

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
    expect(root.style.colorScheme).toBe('dark');
  });

  it('AC19 follows the device when the stored choice is Same as device', () => {
    emulateDevice(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'system');

    applyStoredTheme(...THEME_SCRIPT_ARGUMENTS);

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
  });

  it('follows the device when the browser refuses access to localStorage', () => {
    emulateDevice(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    applyStoredTheme(...THEME_SCRIPT_ARGUMENTS);

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
  });

  it('leaves the page alone when the stored value is no theme', () => {
    emulateDevice(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');

    applyStoredTheme(...THEME_SCRIPT_ARGUMENTS);

    expect(root).not.toHaveAttribute(THEME_ATTRIBUTE);
    expect(root.style.colorScheme).toBe('');
  });
});

describe('THEME_SCRIPT', () => {
  beforeEach(() => {
    localStorage.clear();
    root.removeAttribute(THEME_ATTRIBUTE);
    root.style.removeProperty('color-scheme');
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('AC18 runs on its own, as an inline script, and sets the theme of the device', () => {
    emulateDevice(true);

    // The source of the inline script, run with the two globals of the browser it reads and nothing of this module.
    runInNewContext(THEME_SCRIPT, { window, document });

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
    expect(root.style.colorScheme).toBe('dark');
  });

  it('has no "<", so it cannot close its <script> element', () => {
    expect(THEME_SCRIPT).not.toContain('<');
  });
});
