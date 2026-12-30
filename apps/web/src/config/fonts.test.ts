// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it, vi } from 'vitest';

// next/font is a build-time transform of Next (SWC), which Vitest does not run: the stub hands back the options each
// font was declared with, so the tests read the contract of the font module with the font loader (NFR4 of PCAR-8).
vi.mock('next/font/google', () => {
  const loader = (family: string) => (options: Record<string, unknown>) => ({
    className: `font-${family}`,
    variable: String(options.variable),
    style: { fontFamily: family },
    options,
  });
  return { Zalando_Sans: loader('Zalando Sans') };
});

const fonts = await import('~/config/fonts');
const { zalandoSans } = fonts;

type StubFont = { variable: string; options: Record<string, unknown> };
const optionsOf = (font: unknown) => (font as StubFont).options;

const tokensCss = readFileSync(
  fileURLToPath(new URL('../styles/tokens.css', import.meta.url)),
  'utf8',
);

describe('fonts of every page', () => {
  // PCAR-198: with `swap`, a font that came after the first paint moved the message bar of /en by a line of the title.
  it('preloads only the latin file of Zalando Sans, and never swaps it in after the first paint', () => {
    expect(optionsOf(zalandoSans)).toMatchObject({ subsets: ['latin'], display: 'optional' });
    expect(optionsOf(zalandoSans)).not.toHaveProperty('preload', false);
  });

  it('keeps Zalando Sans variable, so one file holds every weight from 400 to 800', () => {
    expect(optionsOf(zalandoSans)).not.toHaveProperty('weight');
  });

  it('leaves the fallback font to base.css, as Next has no metrics of Zalando Sans to build one', () => {
    expect(optionsOf(zalandoSans)).toHaveProperty('adjustFontFallback', false);
  });

  it('adds no font to the variable of Zalando Sans, as the stacks of tokens.css name the fallback after it', () => {
    expect(optionsOf(zalandoSans)).toHaveProperty('fallback', []);
  });

  it('holds no font of Korean, Japanese or Chinese, whose CSS would ship with every page that imports it', () => {
    expect(Object.keys(fonts)).toEqual(['zalandoSans']);
  });

  it('exposes Zalando Sans as the variable that tokens.css reads', () => {
    expect(zalandoSans.variable).toBe('--font-zalando-sans');
    expect(tokensCss).toContain('var(--font-zalando-sans,');
  });
});
