import { type ReactNode } from 'react';

import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SOLID_SURFACE_CLASS, SOLID_SURFACE_SCRIPT } from './solid-surface';
import { SolidSurfaceScript } from './solid-surface-script';

// The callbacks the server would flush into the <head> of the response, from `useServerInsertedHTML` of Next.
const inserted = vi.hoisted(() => ({ callbacks: [] as (() => ReactNode)[] }));

vi.mock('next/navigation', () => ({
  useServerInsertedHTML: (callback: () => ReactNode) => {
    inserted.callbacks.push(callback);
  },
}));

/** What the server inserts into the <head> on one flush of the stream: every callback, as Next calls them. */
const flush = () => renderToStaticMarkup(<>{inserted.callbacks.map((callback) => callback())}</>);

/** A device that asks for less motion, or one that asks for nothing, with 8 cores and no memory reported. */
function emulateDevice(reduced: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: () => ({ matches: reduced }),
  });
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 });
}

const root = document.documentElement;

describe('<SolidSurfaceScript />', () => {
  beforeEach(() => {
    inserted.callbacks.length = 0;
    root.removeAttribute('class');
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'matchMedia');
    Reflect.deleteProperty(navigator, 'hardwareConcurrency');
  });

  it('AC29 puts the script into the <head> of the response, once', () => {
    renderToStaticMarkup(<SolidSurfaceScript />);

    expect(flush()).toBe(`<script>${SOLID_SURFACE_SCRIPT}</script>`);
    // Next calls the callbacks again on every later flush of the stream: the script is in the page already.
    expect(flush()).toBe('');
  });

  it('AC29 makes the glass solid before the first paint of a page the browser renders itself', () => {
    emulateDevice(true);

    render(<SolidSurfaceScript />);

    expect(root).toHaveClass(SOLID_SURFACE_CLASS);
  });

  it('AC28 leaves the glass of a device that asks for nothing', () => {
    emulateDevice(false);

    render(<SolidSurfaceScript />);

    expect(root).not.toHaveClass(SOLID_SURFACE_CLASS);
  });
});
