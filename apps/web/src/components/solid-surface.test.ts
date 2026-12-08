import { runInNewContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applySolidSurface,
  SOLID_SURFACE_CLASS,
  SOLID_SURFACE_SCRIPT,
  SOLID_SURFACE_SCRIPT_ARGUMENTS,
} from './solid-surface';

// The script that puts `ld-solid` on <html> before the first frame of a device that asks for less transparency or
// motion, or that is a weak device (AC29, NFR8 of PCAR-8): the glass of the page then turns into a solid surface.

const QUERY = '(prefers-reduced-transparency: reduce), (prefers-reduced-motion: reduce)';

/** The device: what it asks for in its settings, and what it tells of its memory and processor. */
function emulateDevice({
  reduced = false,
  deviceMemory,
  hardwareConcurrency = 8,
}: {
  reduced?: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
}) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: query === QUERY && reduced }),
  });
  if (deviceMemory === undefined) Reflect.deleteProperty(navigator, 'deviceMemory');
  else
    Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: deviceMemory });
  Object.defineProperty(navigator, 'hardwareConcurrency', {
    configurable: true,
    value: hardwareConcurrency,
  });
}

const root = document.documentElement;

describe('applySolidSurface', () => {
  beforeEach(() => {
    root.className = 'font-variable';
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'matchMedia');
    Reflect.deleteProperty(navigator, 'deviceMemory');
    Reflect.deleteProperty(navigator, 'hardwareConcurrency');
  });

  it('AC29 makes the glass solid on a device that asks for less transparency or less motion', () => {
    emulateDevice({ reduced: true });

    applySolidSurface(...SOLID_SURFACE_SCRIPT_ARGUMENTS);

    expect(root).toHaveClass(SOLID_SURFACE_CLASS);
  });

  it('AC28 keeps the glass on a device that asks for nothing and has more than 2 GB and 2 cores', () => {
    emulateDevice({ deviceMemory: 4, hardwareConcurrency: 4 });

    applySolidSurface(...SOLID_SURFACE_SCRIPT_ARGUMENTS);

    expect(root).not.toHaveClass(SOLID_SURFACE_CLASS);
  });

  it('keeps the glass when the browser tells nothing of the memory, as Firefox and Safari do', () => {
    emulateDevice({ hardwareConcurrency: 8 });

    applySolidSurface(...SOLID_SURFACE_SCRIPT_ARGUMENTS);

    expect(root).not.toHaveClass(SOLID_SURFACE_CLASS);
  });

  it.each([0.5, 1, 2])('makes the glass solid on a device with %s GB of memory', (deviceMemory) => {
    emulateDevice({ deviceMemory });

    applySolidSurface(...SOLID_SURFACE_SCRIPT_ARGUMENTS);

    expect(root).toHaveClass(SOLID_SURFACE_CLASS);
  });

  it.each([1, 2])('makes the glass solid on a device with %s cores', (hardwareConcurrency) => {
    emulateDevice({ hardwareConcurrency });

    applySolidSurface(...SOLID_SURFACE_SCRIPT_ARGUMENTS);

    expect(root).toHaveClass(SOLID_SURFACE_CLASS);
  });

  it('keeps the glass when the browser reports 0 cores, which means it does not tell', () => {
    emulateDevice({ hardwareConcurrency: 0 });

    applySolidSurface(...SOLID_SURFACE_SCRIPT_ARGUMENTS);

    expect(root).not.toHaveClass(SOLID_SURFACE_CLASS);
  });

  it('keeps the class of the font next to ld-solid', () => {
    emulateDevice({ reduced: true });

    applySolidSurface(...SOLID_SURFACE_SCRIPT_ARGUMENTS);

    expect(root).toHaveClass('font-variable');
  });
});

describe('SOLID_SURFACE_SCRIPT', () => {
  it('is smaller than 1 KB, as NFR8 asks of a script that blocks the first frame', () => {
    expect(new TextEncoder().encode(SOLID_SURFACE_SCRIPT).length).toBeLessThan(1024);
  });

  it('cannot close its <script> element', () => {
    expect(SOLID_SURFACE_SCRIPT).not.toMatch(/<\/script/i);
  });

  it('AC29 runs on its own, with nothing but the globals of the browser', () => {
    const add = vi.fn();
    const browser = {
      window: { matchMedia: (query: string) => ({ matches: query === QUERY }) },
      navigator: { hardwareConcurrency: 8 },
      document: { documentElement: { classList: { add } } },
    };

    runInNewContext(SOLID_SURFACE_SCRIPT, browser);

    expect(add).toHaveBeenCalledWith(SOLID_SURFACE_CLASS);
  });
});
