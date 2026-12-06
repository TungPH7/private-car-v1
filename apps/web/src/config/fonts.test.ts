// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it, vi } from 'vitest';

// next/font is a build-time transform of Next (SWC), which Vitest does not run: the stub hands back the options each
// font was declared with, so the tests read the contract of the font modules with the font loader (NFR4 of PCAR-8).
vi.mock('next/font/google', () => {
  const loader = (family: string) => (options: Record<string, unknown>) => ({
    className: `font-${family}`,
    variable: String(options.variable),
    style: { fontFamily: family },
    options,
  });
  return {
    Zalando_Sans: loader('Zalando Sans'),
    Noto_Sans_KR: loader('Noto Sans KR'),
    Noto_Sans_JP: loader('Noto Sans JP'),
    Noto_Sans_SC: loader('Noto Sans SC'),
  };
});

const fonts = await import('~/config/fonts');
const { notoSansKr, notoSansJp, notoSansSc } = await import('~/config/fonts-cjk');
const { zalandoSans } = fonts;

type StubFont = { variable: string; options: Record<string, unknown> };
const optionsOf = (font: unknown) => (font as StubFont).options;

const tokensCss = readFileSync(
  fileURLToPath(new URL('../styles/tokens.css', import.meta.url)),
  'utf8',
);

describe('fonts of every page', () => {
  it('preloads only the latin file of Zalando Sans and swaps it in when it arrives', () => {
    expect(optionsOf(zalandoSans)).toMatchObject({ subsets: ['latin'], display: 'swap' });
    expect(optionsOf(zalandoSans)).not.toHaveProperty('preload', false);
  });

  it('keeps Zalando Sans variable, so one file holds every weight from 400 to 800', () => {
    expect(optionsOf(zalandoSans)).not.toHaveProperty('weight');
  });

  it('holds no font of Korean, Japanese or Chinese, whose CSS would ship with every page that imports it', () => {
    expect(Object.keys(fonts)).toEqual(['zalandoSans']);
  });
});

describe('fonts of the pages in Korean, Japanese and Chinese', () => {
  it.each([
    ['Noto Sans KR', notoSansKr],
    ['Noto Sans JP', notoSansJp],
    ['Noto Sans SC', notoSansSc],
  ])('loads %s at 400 and 700, never preloaded and never swapped in late', (_family, font) => {
    expect(optionsOf(font)).toMatchObject({
      weight: ['400', '700'],
      preload: false,
      display: 'optional',
    });
  });
});

describe('CSS variables of the fonts', () => {
  it.each([
    ['Zalando Sans', zalandoSans, '--font-zalando-sans'],
    ['Noto Sans KR', notoSansKr, '--font-noto-sans-kr'],
    ['Noto Sans JP', notoSansJp, '--font-noto-sans-jp'],
    ['Noto Sans SC', notoSansSc, '--font-noto-sans-sc'],
  ])('exposes %s as the variable that tokens.css reads', (_family, font, variable) => {
    expect(font.variable).toBe(variable);
    expect(tokensCss).toContain(`var(${variable},`);
  });
});
