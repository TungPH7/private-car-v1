import { type ReactNode } from 'react';

import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { THEME_ATTRIBUTE, THEME_STORAGE_KEY } from '~/config/theme';

import { ThemeFirstFrame } from './theme-first-frame';
import { THEME_SCRIPT } from './theme-script';

// The callbacks the server would flush into the <head> of the response, from `useServerInsertedHTML` of Next.
const inserted = vi.hoisted(() => ({ callbacks: [] as (() => ReactNode)[] }));

vi.mock('next/navigation', () => ({
  useServerInsertedHTML: (callback: () => ReactNode) => {
    inserted.callbacks.push(callback);
  },
}));

/** What the server inserts into the <head> on one flush of the stream: every callback, as Next calls them. */
const flush = () => renderToStaticMarkup(<>{inserted.callbacks.map((callback) => callback())}</>);

/** The `prefers-color-scheme` of the device, as jsdom has no matchMedia. */
function emulateDevice(dark: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: query === '(prefers-color-scheme: dark)' && dark }),
  });
}

const root = document.documentElement;

describe('<ThemeFirstFrame />', () => {
  beforeEach(() => {
    inserted.callbacks.length = 0;
    localStorage.clear();
    root.removeAttribute(THEME_ATTRIBUTE);
    root.style.removeProperty('color-scheme');
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('AC18 puts the theme script into the <head> of the response, once', () => {
    renderToStaticMarkup(<ThemeFirstFrame />);

    expect(flush()).toBe(`<script>${THEME_SCRIPT}</script>`);
    // Next calls the callbacks again on every later flush of the stream: the script is in the page already.
    expect(flush()).toBe('');
  });

  it('AC18 sets the theme of the device before the first paint of a page the browser renders itself', () => {
    emulateDevice(true);

    render(<ThemeFirstFrame />);

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
    expect(root.style.colorScheme).toBe('dark');
  });

  it('AC19 sets the stored choice before the first paint of a page the browser renders itself', () => {
    emulateDevice(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');

    render(<ThemeFirstFrame />);

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'light');
  });

  it('leaves the mode the script set before hydration alone', () => {
    emulateDevice(true);
    root.setAttribute(THEME_ATTRIBUTE, 'light');

    render(<ThemeFirstFrame />);

    expect(root).toHaveAttribute(THEME_ATTRIBUTE, 'light');
  });
});
