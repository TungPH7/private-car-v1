// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { parseCssBlocks } from '~/testing/css-blocks';

/**
 * Guards of the "Lantern Drivers Web" design system (PCAR-9). jsdom computes no styles, so these tests read the CSS
 * files as text: the four theme combinations of `tokens.css` (ADR-0003), WCAG AA contrast of the text pairs in each of
 * them, tokens that components use but nobody declares, raw colours outside `tokens.css`, and the catalogue in
 * `docs/design-system/web.md`.
 */

const readText = (relativePath: string) =>
  readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

const tokensCss = readText('./tokens.css');
const baseCss = readText('./base.css');
const componentsCss = readText('./components.css');
const catalogue = readText('../../../../docs/design-system/web.md');

const tokenBlocks = parseCssBlocks(tokensCss);

const ROOT = ':root';
const DARK = ":root[data-mode='dark']";
const CHRISTMAS = ":root[data-holiday='christmas']";
const CHRISTMAS_DARK = ":root[data-holiday='christmas'][data-mode='dark']";

/** The declarations of one theme block, at the top of `@layer tokens` (not inside a media query). */
function themeBlock(selector: string): Map<string, string> {
  const block = tokenBlocks.find(
    (candidate) =>
      candidate.path.length === 2 &&
      candidate.path[0] === '@layer tokens' &&
      candidate.path[1] === selector,
  );
  if (!block) throw new Error(`tokens.css has no block ${selector} in @layer tokens`);
  return block.declarations;
}

type Mode = 'light' | 'dark';
type Holiday = 'default' | 'christmas';

/** The tokens in effect for one combination of `data-mode` and `data-holiday`, as the cascade applies them. */
function tokensOf(mode: Mode, holiday: Holiday): Map<string, string> {
  const layers = [themeBlock(ROOT)];
  if (mode === 'dark') layers.push(themeBlock(DARK));
  if (holiday === 'christmas') layers.push(themeBlock(CHRISTMAS));
  if (mode === 'dark' && holiday === 'christmas') layers.push(themeBlock(CHRISTMAS_DARK));
  const merged = new Map<string, string>();
  for (const layer of layers) for (const [name, value] of layer) merged.set(name, value);
  return merged;
}

function resolveColor(tokens: Map<string, string>, name: string): string {
  const value = tokens.get(name);
  if (value === undefined) throw new Error(`token ${name} is not declared`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference?.[1] ? resolveColor(tokens, reference[1]) : value;
}

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

const COMBINATIONS: [Mode, Holiday][] = [
  ['light', 'default'],
  ['dark', 'default'],
  ['light', 'christmas'],
  ['dark', 'christmas'],
];

const HEX_COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/;

describe('tokens.css', () => {
  it('declares a block for each of the four combinations of data-mode and data-holiday', () => {
    for (const selector of [ROOT, DARK, CHRISTMAS, CHRISTMAS_DARK]) {
      expect(themeBlock(selector).size).toBeGreaterThan(0);
    }
  });

  it('gives every colour of the light theme a dark value, except the colours that stay the same in both', () => {
    const sameInBothModes = new Set([
      '--blue',
      '--on-blue',
      '--chat-whatsapp',
      '--chat-kakaotalk',
      '--chat-kakaotalk-ink',
      '--chat-line',
      '--chat-zalo',
      '--chat-messenger',
      '--chat-dot-ink',
      '--snow-near',
      '--snow-mid',
      '--snow-far',
    ]);
    const colours = [...themeBlock(ROOT)].filter(([, value]) => HEX_COLOR.test(value));
    const dark = themeBlock(DARK);

    const missing = colours
      .map(([name]) => name)
      .filter((name) => !sameInBothModes.has(name) && !dark.has(name));

    expect(missing).toEqual([]);
  });

  it('keeps the brand blue in the Christmas theme and changes only the accent group', () => {
    const accentGroup = ['--accent', '--accent-text', '--accent-tint'];

    expect([...themeBlock(CHRISTMAS).keys()].sort()).toEqual(accentGroup);
    expect([...themeBlock(CHRISTMAS_DARK).keys()].sort()).toEqual(accentGroup);
  });

  // USR-HOME01.12: the snow of the Christmas hero, three layers of white dots, the same on the light and the dark photo.
  // The Christmas blocks still change only the accent group, so the snow is declared once, in :root.
  it.each([
    ['--snow-near', '#ffffffe6'],
    ['--snow-mid', '#ffffffb3'],
    ['--snow-far', '#ffffff8c'],
  ])('declares %s, a layer of the snow of the Christmas hero, in :root', (name, value) => {
    expect(themeBlock(ROOT).get(name)).toBe(value);
  });

  it('gives the snow of the Christmas hero a loop of 24 seconds, which reduced motion leaves alone', () => {
    expect(themeBlock(ROOT).get('--dur-snow')).toBe('24s');
    const reducedMotion = tokenBlocks.filter((block) =>
      block.path.some((prelude) => prelude.includes('prefers-reduced-motion')),
    );
    expect(reducedMotion.length).toBeGreaterThan(0);
    for (const block of reducedMotion) expect(block.declarations.has('--dur-snow')).toBe(false);
  });

  it.each(COMBINATIONS)(
    'meets WCAG AA for the text pairs of the design system in %s mode with the %s holiday theme',
    (mode, holiday) => {
      const tokens = tokensOf(mode, holiday);
      const normalText: [string, string][] = [
        ['--ink', '--bg'],
        ['--ink', '--bg-alt'],
        ['--ink', '--surface'],
        ['--ink-muted', '--bg'],
        ['--ink-muted', '--bg-alt'],
        ['--ink-muted', '--surface'],
        ['--ink-faint', '--bg'],
        ['--ink-faint', '--bg-alt'],
        ['--ink-faint', '--surface'],
        ['--blue-text', '--bg'],
        ['--blue-text', '--bg-alt'],
        ['--blue-text', '--surface'],
        ['--on-blue', '--blue'],
        ['--on-blue', '--blue-hover'],
        ['--blue-strong', '--blue-tint'],
        ['--accent-text', '--accent-tint'],
        ['--accent-text', '--surface'],
      ];
      // blue-bright is only for text of 24px and more, which WCAG counts as large text.
      const largeText: [string, string][] = [['--blue-bright', '--bg']];

      const failing = [
        ...normalText.map((pair) => ({ pair, minimum: 4.5 })),
        ...largeText.map((pair) => ({ pair, minimum: 3 })),
      ]
        .map(({ pair: [foreground, background], minimum }) => ({
          pair: `${foreground} on ${background}`,
          ratio: contrast(resolveColor(tokens, foreground), resolveColor(tokens, background)),
          minimum,
        }))
        .filter(({ ratio, minimum }) => ratio < minimum);

      expect(failing).toEqual([]);
    },
  );

  it('falls back to a font of the device when next/font has not set the variable of a font', () => {
    const root = themeBlock(ROOT);

    for (const name of ['--font-sans', '--font-sans-ko', '--font-sans-ja', '--font-sans-zh']) {
      const references = [...(root.get(name) ?? '').matchAll(/var\((--[\w-]+)(,[^)]*)?\)/g)];
      expect(references.length, name).toBeGreaterThan(0);
      for (const [reference, variable, fallback] of references) {
        expect(fallback, `${name}: ${reference} needs a fallback`).toBeDefined();
        expect(variable).toBe('--font-zalando-sans');
      }
    }
  });

  // AC16 and the Font decision of docs/specs/PCAR-8/plan.md: the web loads no font of Korean, Japanese or Chinese, so
  // each stack names the fonts that iOS and macOS, then Windows, then Android ship, after Zalando Sans for Latin text.
  it.each([
    [
      '--font-sans-ko',
      "'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans CJK KR', 'Noto Sans KR', sans-serif",
    ],
    [
      '--font-sans-ja',
      "'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', Meiryo, 'Noto Sans CJK JP', 'Noto Sans JP', sans-serif",
    ],
    [
      '--font-sans-zh',
      "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Noto Sans SC', sans-serif",
    ],
  ])('draws the text of %s with the fonts of the device', (name, deviceFonts) => {
    const stack = (themeBlock(ROOT).get(name) ?? '').replace(/\s+/g, ' ');

    expect(stack).toBe(
      `var(--font-zalando-sans, 'Zalando Sans'), 'Zalando Sans Fallback', ${deviceFonts}`,
    );
  });

  it.each(['--font-sans', '--font-sans-ko', '--font-sans-ja', '--font-sans-zh'])(
    'puts the fallback of Zalando Sans right after it in %s, so the swap moves no text',
    (name) => {
      const stack = (themeBlock(ROOT).get(name) ?? '').replace(/\s+/g, ' ');

      expect(stack).toMatch(
        /^var\(--font-zalando-sans, 'Zalando Sans'\), 'Zalando Sans Fallback', /,
      );
    },
  );
});

describe('fallback font of Zalando Sans', () => {
  it('is Arial, resized to the metrics of Zalando Sans, as base.css declares it', () => {
    const faces = parseCssBlocks(baseCss)
      .filter((block) => block.path.at(-1) === '@font-face')
      .map((block) => Object.fromEntries(block.declarations));

    expect(faces).toEqual([
      {
        'font-family': "'Zalando Sans Fallback'",
        src: "local('Arial')",
        'ascent-override': '91.85%',
        'descent-override': '23.82%',
        'line-gap-override': '0%',
        'size-adjust': '104.95%',
      },
    ]);
  });
});

describe('base.css and components.css', () => {
  const declaredTokens = new Set(
    tokenBlocks
      .flatMap((block) => [...block.declarations.keys()])
      .filter((name) => name.startsWith('--')),
  );

  it.each([
    ['base.css', baseCss],
    ['components.css', componentsCss],
  ])('%s uses only tokens that tokens.css declares', (_file, css) => {
    const used = [...css.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name ?? '');

    expect(used.filter((name) => !declaredTokens.has(name))).toEqual([]);
  });

  it.each([
    ['base.css', baseCss],
    ['components.css', componentsCss],
  ])('%s takes every colour from a token, with no raw colour value', (_file, css) => {
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

    expect(withoutComments.match(/#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch)\(/g)).toBeNull();
  });

  it.each([
    ['base.css', baseCss],
    ['components.css', componentsCss],
    ['tokens.css', tokensCss],
  ])('%s puts its rules in the layer order of ADR-0003', (_file, css) => {
    expect(css).toContain('@layer reset, tokens, base, components, utilities;');
  });
});

describe('rim of the glass (AC28)', () => {
  const componentBlocks = parseCssBlocks(componentsCss);
  const declarationsOf = (selector: string) =>
    componentBlocks.find(
      (candidate) => candidate.path.join(' | ') === ['@layer components', selector].join(' | '),
    )?.declarations;

  // The human chose on 2026-12-08 an even 1px rim of one colour on the four sides, in place of the lit lines at the
  // top and the bottom, which made the rim look thicker above and below than on the sides.
  it.each(['.ld-glass', '.ld-glass-thick'])(
    '%s has an even 1px rim of --rim-low and no inset line of light',
    (selector) => {
      const declarations = declarationsOf(selector);

      expect(declarations?.get('border')).toBe('1px solid var(--rim-low)');
      expect(declarations?.get('box-shadow')).toBe('var(--shadow-lg)');
    },
  );

  it('a button on glass keeps the rim of the glass', () => {
    expect(declarationsOf(':is(.ld-btn, .ld-iconbtn).ld-glass')?.get('border-color')).toBe(
      'var(--rim-low)',
    );
  });

  it.each<[Mode, Holiday, string]>([
    ['light', 'default', '#ffffffb3'],
    ['dark', 'default', '#ffffff33'],
    ['light', 'christmas', '#ffffffb3'],
    ['dark', 'christmas', '#ffffff33'],
  ])('--rim-low in %s mode, %s theme, is %s', (mode, holiday, color) => {
    expect(resolveColor(tokensOf(mode, holiday), '--rim-low')).toBe(color);
  });

  it('no token draws a lit line inside the glass any more', () => {
    expect(tokensCss).not.toContain('--glass-edge');
    expect(componentsCss).not.toContain('--glass-edge');
  });
});

describe('solid surface of the glass (AC29, NFR8)', () => {
  const componentBlocks = parseCssBlocks(componentsCss);
  const GLASS = ':is(.ld-glass, .ld-glass-thick)';
  // Only the background and the filter change, never a size or a position, so the layout does not shift (CLS 0).
  const SOLID = new Map([
    ['background', 'var(--surface)'],
    ['-webkit-backdrop-filter', 'none'],
    ['backdrop-filter', 'none'],
  ]);

  it.each([
    ['the class the inline script puts on <html>', [`:root.ld-solid ${GLASS}`]],
    [
      'a browser with no backdrop-filter',
      [
        '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))',
        GLASS,
      ],
    ],
    [
      'a device that asks for less transparency or less motion',
      ['@media (prefers-reduced-transparency: reduce), (prefers-reduced-motion: reduce)', GLASS],
    ],
  ])('turns every glass surface into the surface colour of the theme for %s', (_case, path) => {
    const block = componentBlocks.find(
      (candidate) => candidate.path.join(' | ') === ['@layer components', ...path].join(' | '),
    );

    expect(block?.declarations).toEqual(SOLID);
  });
});

describe('docs/design-system/web.md', () => {
  it('lists every token of tokens.css', () => {
    const tokens = [
      ...new Set(tokenBlocks.flatMap((block) => [...block.declarations.keys()])),
    ].filter((name) => name.startsWith('--'));

    expect(tokens.filter((name) => !catalogue.includes(`\`${name}\``))).toEqual([]);
  });

  it('lists every ld-* class of components.css', () => {
    const classes = [
      ...new Set([...componentsCss.matchAll(/\.(ld-[\w-]+)/g)].map(([, name]) => name ?? '')),
    ];

    expect(classes.filter((name) => !catalogue.includes(`\`${name}\``))).toEqual([]);
  });
});
