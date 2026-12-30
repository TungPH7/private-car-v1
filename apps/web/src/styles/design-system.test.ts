// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { ICON_NAMES } from '~/components/icon';
import { parseCssBlocks } from '~/testing/css-blocks';
import { cssReachedFrom } from '~/testing/css-imports';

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
const routesCss = readText('./routes.css');
const tripsCss = readText('./trips.css');
const infoCss = readText('./info.css');
const fleetCss = readText('./fleet.css');
const chooserCss = readText('./chooser.css');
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
      '--chat-wechat',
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
        // "Stop 1 of 3" on the band of the stops (USR-ROUT02.16 of PCAR-140)
        ['--accent-text', '--bg-alt'],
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
    'puts the fallback of Zalando Sans right after it in %s, for a first paint without the font',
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

describe('base.css, components.css, routes.css, trips.css, info.css, fleet.css and chooser.css', () => {
  // fleet.css declares the three text styles of its two pages itself (PCAR-177).
  const declaredTokens = new Set(
    [...tokenBlocks, ...parseCssBlocks(fleetCss)]
      .flatMap((block) => [...block.declarations.keys()])
      .filter((name) => name.startsWith('--')),
  );

  it.each([
    ['base.css', baseCss],
    ['components.css', componentsCss],
    ['routes.css', routesCss],
    ['trips.css', tripsCss],
    ['info.css', infoCss],
    ['fleet.css', fleetCss],
    ['chooser.css', chooserCss],
  ])('%s uses only declared tokens', (_file, css) => {
    const used = [...css.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name ?? '');

    expect(used.filter((name) => !declaredTokens.has(name))).toEqual([]);
  });

  it.each([
    ['base.css', baseCss],
    ['components.css', componentsCss],
    ['routes.css', routesCss],
    ['trips.css', tripsCss],
    ['info.css', infoCss],
    ['fleet.css', fleetCss],
    ['chooser.css', chooserCss],
  ])('%s takes every colour from a token, with no raw colour value', (_file, css) => {
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

    expect(withoutComments.match(/#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch)\(/g)).toBeNull();
  });

  it.each([
    ['base.css', baseCss],
    ['components.css', componentsCss],
    ['routes.css', routesCss],
    ['trips.css', tripsCss],
    ['info.css', infoCss],
    ['fleet.css', fleetCss],
    ['chooser.css', chooserCss],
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
  const GLASS = ':is(.ld-glass, .ld-glass-thick, .ld-glass-liquid)';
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

// Epic PCAR-52 (PCAR-53): the tokens of the message bar of the home page (USR-HOME01.22–.29), the route list
// (USR-ROUT01) and the route page (USR-ROUT02), from the Design System section of docs/specs/PCAR-52/design.md.
describe('tokens of the routes and the message bar (PCAR-52)', () => {
  const LIGHT_DEPTH =
    'inset 0 1px 0 #ffffffe6, inset 0 -1px 0 #ffffff66, inset 0 0 22px #ffffff2e, inset 0 -12px 20px -14px #ffffffa6';
  // Dark: the alpha of each inner line is half of the light one (proposal of ux, agreed on 2026-12-12).
  const DARK_DEPTH =
    'inset 0 1px 0 #ffffff73, inset 0 -1px 0 #ffffff33, inset 0 0 22px #ffffff17, inset 0 -12px 20px -14px #ffffff53';

  it.each<[string, string, string]>([
    // The light values of the liquid glass are those of the prototype of the search bar of PCAR-8. The dark glass is
    // as opaque as --glass of the dark mode, not the #121c2e99 of the proposal: at 60% the ink of a field on hover, on
    // the lightest stops of the hero photo, falls to 4.0:1 (see the contrast test below).
    ['--glass-liquid', '#ffffff66', '#121c2eb8'],
    ['--liquid-sheen', '#ffffff8c', '#ffffff1a'],
    ['--rim', '#fffffff2', '#ffffff59'],
    ['--blur-liquid', '12px', '12px'],
    ['--liquid-saturate', '180%', '180%'],
    ['--liquid-brightness', '1.08', '1'],
    ['--liquid-depth', LIGHT_DEPTH, DARK_DEPTH],
    [
      '--photo-shade',
      'linear-gradient(to top, #0e1a2bd9 0%, #0e1a2bb8 40%, transparent 78%)',
      'linear-gradient(to top, #0e1a2bd9 0%, #0e1a2bb8 40%, transparent 78%)',
    ],
    ['--text-card-title', '1.125rem', '1.125rem'],
    ['--leading-card-title', '1.5rem', '1.5rem'],
    ['--text-menu-link', '1.0625rem', '1.0625rem'],
    ['--stepper-btn', '2rem', '2rem'],
    ['--contactbar-h', '4rem', '4rem'],
  ])(
    'declares %s: %s in light mode, %s in dark mode, the same in both holiday themes',
    (name, light, dark) => {
      for (const holiday of ['default', 'christmas'] as const) {
        expect(tokensOf('light', holiday).get(name)?.replace(/\s+/g, ' ')).toBe(light);
        expect(tokensOf('dark', holiday).get(name)?.replace(/\s+/g, ' ')).toBe(dark);
      }
    },
  );

  /** Puts a colour with an alpha channel over an opaque one, as the browser paints it. */
  function over(top: string, bottom: string): string {
    const alpha = top.length === 9 ? Number.parseInt(top.slice(7, 9), 16) / 255 : 1;
    const channel = (hex: string, start: number) =>
      Number.parseInt(hex.slice(start, start + 2), 16);
    return `#${[1, 3, 5]
      .map((start) =>
        Math.round(channel(top, start) * alpha + channel(bottom, start) * (1 - alpha)),
      )
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('')}`;
  }

  // USR-HOME01.22: the labels and the text of the fields are ink on the liquid glass, at rest and on hover, when the
  // field takes liquid-sheen. Behind the glass is the hero photo (each colour stop of --photo-sea), the page colour
  // where the photo fades out, or, once a real photo comes, as bright as white.
  it.each(COMBINATIONS)(
    'keeps ink on the liquid glass at 4.5:1 or more, at rest and on hover, in %s mode with the %s holiday theme',
    (mode, holiday) => {
      const tokens = tokensOf(mode, holiday);
      const photoStops = [...(tokens.get('--photo-sea') ?? '').matchAll(/#[0-9a-f]{6}\b/g)].map(
        ([stop]) => stop,
      );
      const backdrops = [...photoStops, resolveColor(tokens, '--bg'), '#ffffff'];
      const ink = resolveColor(tokens, '--ink');

      const failing = backdrops.flatMap((backdrop) => {
        const glass = over(resolveColor(tokens, '--glass-liquid'), backdrop);
        const hover = over(resolveColor(tokens, '--liquid-sheen'), glass);
        return [
          { backdrop, state: 'rest', ratio: contrast(ink, glass) },
          { backdrop, state: 'hover', ratio: contrast(ink, hover) },
        ].filter(({ ratio }) => ratio < 4.5);
      });

      expect(photoStops.length).toBeGreaterThan(0);
      expect(failing).toEqual([]);
    },
  );

  // NFR24 of PCAR-52: the white text of a route card reads at 4.5:1 thanks to photo-shade, even on a white photo. The
  // text of the card sits where the shade is at least the stop at 40% (see ld-route-card in routes.css).
  it.each(COMBINATIONS)(
    'keeps the white text of a route card at 4.5:1 on photo-shade over a white photo in %s mode with the %s theme',
    (mode, holiday) => {
      const tokens = tokensOf(mode, holiday);
      const stops = [...(tokens.get('--photo-shade') ?? '').matchAll(/(#[0-9a-f]{8}) (\d+)%/g)]
        .map(([, color, position]) => ({ color: color ?? '', position: Number(position) }))
        .filter(({ position }) => position <= 40);

      expect(stops.map(({ position }) => position)).toEqual([0, 40]);
      for (const { color } of stops) {
        expect(
          contrast(resolveColor(tokens, '--on-blue'), over(color, '#ffffff')),
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});

describe('liquid glass and the message bar in components.css (PCAR-52)', () => {
  const componentBlocks = parseCssBlocks(componentsCss);
  const declarationsOf = (selector: string, ...media: string[]) =>
    componentBlocks.find(
      (candidate) =>
        candidate.path.join(' | ') === ['@layer components', ...media, selector].join(' | '),
    )?.declarations;

  it('draws ld-glass-liquid with the liquid tokens: sheen over the glass, blur, depth inside and a lit rim', () => {
    const glass = declarationsOf('.ld-glass-liquid');

    expect(glass?.get('background')).toBe(
      'linear-gradient(172deg, var(--liquid-sheen) 0%, transparent 46%), var(--glass-liquid)',
    );
    expect(glass?.get('backdrop-filter')?.replace(/\s+/g, ' ')).toBe(
      'blur(var(--blur-liquid)) saturate(var(--liquid-saturate)) brightness(var(--liquid-brightness))',
    );
    expect(glass?.get('box-shadow')).toBe('var(--liquid-depth), var(--shadow-lg)');
    expect(declarationsOf('.ld-glass-liquid::before')?.get('padding')).toBe('1.5px');
  });

  // USR-HOME01.22–.28: only ink on the liquid glass, the labels and the placeholder too, to keep 4.5:1.
  it.each(['.ld-search__label', '.ld-search__input', '.ld-search__input::placeholder'])(
    '%s is ink',
    (selector) => {
      expect(declarationsOf(selector)?.get('color')).toBe('var(--ink)');
    },
  );

  const twoByTwo = '@media (min-width: 420px) and (max-width: 899px)';

  it('lays the message bar out in one row from 900px, 2 × 2 from 420px and one column below', () => {
    expect(declarationsOf('.ld-search')?.get('grid-template-columns')).toBe('minmax(0, 1fr)');
    expect(declarationsOf('.ld-search', twoByTwo)?.get('grid-template-columns')).toBe(
      'calc(50% - var(--space-1) / 2) minmax(0, 1fr) auto',
    );
    expect(
      declarationsOf('.ld-search', '@media (min-width: 900px)')?.get('grid-template-columns'),
    ).toBe('minmax(0, 1fr) minmax(0, 1fr) auto auto auto');
  });

  // Bug PCAR-99: from 900px Pickup time and Passengers are as wide as their content, so the whole date and time shows.
  it('keeps the long error of the pickup time from widening its column from 900px', () => {
    expect(declarationsOf('.ld-search__error', '@media (min-width: 900px)')?.get('contain')).toBe(
      'inline-size',
    );
  });

  // Out of the flow, an auto end line is the edge of the grid, not the next line: each end is named.
  it('puts the swap button on the area of From and To, both ends of each line named', () => {
    expect(declarationsOf('.ld-search__swap')?.get('grid-row')).toBe('1 / 3');
    expect(declarationsOf('.ld-search__swap')?.get('grid-column')).toBe('1 / 2');
    expect(declarationsOf('.ld-search__swap', '@media (min-width: 420px)')?.get('grid-row')).toBe(
      '1 / 2',
    );
    expect(
      declarationsOf('.ld-search__swap', '@media (min-width: 420px)')?.get('grid-column'),
    ).toBe('1 / 3');
  });

  // Bug PCAR-135: halves cut the pickup time in the grid of 2 × 2. Row 2 has its own split, Passengers as wide as its
  // content, while From and To keep the halves of row 1, with the swap button on the line between them.
  it('gives the pickup time the room Passengers leaves in row 2 from 420px to 899px, and halves to From and To', () => {
    expect(
      declarationsOf('.ld-search__swap + .ld-search__field', twoByTwo)?.get('grid-column'),
    ).toBe('2 / 4');
    expect(declarationsOf('.ld-search__cell', twoByTwo)?.get('grid-column')).toBe('1 / 3');
    expect(declarationsOf('.ld-search__swap', twoByTwo)?.get('grid-column')).toBe('1 / 4');
  });

  it.each([
    '@media (min-width: 420px) and (max-width: 599px)',
    '@media (min-width: 900px) and (max-width: 1199px)',
  ])('gives the room of the icons to the text of the fields in %s', (media) => {
    expect(declarationsOf('.ld-search__icon', media)?.get('display')).toBe('none');
  });

  it('narrows the padding of Pickup time and Passengers from 420px to 479px, where Firefox still cut the time', () => {
    const narrow = '@media (min-width: 420px) and (max-width: 479px)';
    const pickup = declarationsOf('.ld-search__cell > .ld-search__field', narrow);

    expect(pickup?.get('padding-left')).toBe('var(--space-2)');
    expect(pickup?.get('padding-right')).toBe('0');
    expect(
      declarationsOf('.ld-search__cell + .ld-search__field', narrow)?.get('padding-inline'),
    ).toBe('var(--space-1)');
  });

  // Bug PCAR-103: the text of From ran 2px under the button, which hid the end of a long name or its ellipsis.
  it('keeps the text of From and To clear of the half of the swap button over their edge from 420px', () => {
    const media = '@media (min-width: 420px)';

    expect(
      declarationsOf('.ld-search__field:has(+ .ld-search__swap)', media)?.get('padding-right'),
    ).toBe('calc(var(--stepper-btn) / 2)');
    expect(declarationsOf('.ld-search__swap + .ld-search__field', media)?.get('padding-left')).toBe(
      'calc(var(--space-3) + var(--stepper-btn) / 2)',
    );
  });

  it('dims a stepper button with aria-disabled, which keeps its focus, rather than the disabled attribute', () => {
    expect(declarationsOf(".ld-stepper__btn[aria-disabled='true']")?.get('opacity')).toBe(
      'var(--disabled-opacity)',
    );
  });

  it('draws the swap and the stepper buttons round, of --stepper-btn, with a touch area of --tap-min', () => {
    const buttons = ':is(.ld-search__swap, .ld-stepper__btn)';

    expect(declarationsOf(buttons)?.get('width')).toBe('var(--stepper-btn)');
    expect(declarationsOf(buttons)?.get('height')).toBe('var(--stepper-btn)');
    expect(declarationsOf(buttons)?.get('border-radius')).toBe('var(--radius-full)');
    expect(declarationsOf(`${buttons}::before`)?.get('width')).toBe('var(--tap-min)');
    expect(declarationsOf(`${buttons}::before`)?.get('height')).toBe('var(--tap-min)');
  });

  // A width in ch follows the glyph "0" of the font: when the web font replaces its fallback, the number grew and the
  // "+" after it moved by 3px, a layout shift of the message bar (PCAR-76, AC1).
  it('gives the number of the stepper a width of the spacing scale, which no font changes', () => {
    expect(declarationsOf('.ld-stepper__input')?.get('width')).toBe('var(--space-8)');
  });
});

describe('routes.css (PCAR-52)', () => {
  const routeBlocks = parseCssBlocks(routesCss);
  const declarationsOf = (selector: string) =>
    routeBlocks.find(
      (candidate) => candidate.path.join(' | ') === ['@layer components', selector].join(' | '),
    )?.declarations;

  // The shade grows with the text of the card: its layer is 1 / 40% = 2.5 times as tall as the text, from the bottom of
  // the card, so the top of the text is always at the stop of 40% or lower, whatever the size of the card or the length
  // of the route name.
  it('lays photo-shade under the text of a route card, 2.5 times as tall as the text', () => {
    const shade = declarationsOf('.ld-route-card__body::before');

    expect(shade?.get('background')).toBe('var(--photo-shade)');
    expect(shade?.get('height')).toBe('250%');
    expect(shade?.get('bottom')).toBe('0');
  });

  it.each(['.ld-route-card__title', '.ld-route-card__meta', '.ld-route-card__prices'])(
    'draws the text of %s in on-blue, on the shade',
    (selector) => {
      expect(declarationsOf(selector)?.get('color')).toBe('var(--on-blue)');
    },
  );

  it('zooms the photo of a route card only by transform, and not when the device asks for less motion', () => {
    expect(declarationsOf('.ld-route-card:hover .ld-route-card__media')?.get('transform')).toBe(
      'scale(1.03)',
    );
    const reduced = routeBlocks.find(
      (block) =>
        block.path.some((prelude) => prelude.includes('prefers-reduced-motion: reduce')) &&
        block.path.at(-1) === '.ld-route-card:hover .ld-route-card__media',
    );
    expect(reduced?.declarations.get('transform')).toBe('none');
  });
});

// Epic PCAR-140 (PCAR-141): the tokens of the redrawn route page (USR-ROUT02), from the Design System section of
// docs/specs/PCAR-140/design.md.
describe('tokens of the redrawn route page (PCAR-140)', () => {
  it.each<[string, string, string]>([
    ['--sky', '#00a0f0', '#38bdf8'],
    ['--text-h3', '1.375rem', '1.375rem'],
    ['--leading-h3', '1.75rem', '1.75rem'],
    ['--tracking-h3', '-0.015em', '-0.015em'],
    ['--text-price', '1.0625rem', '1.0625rem'],
    ['--leading-price', '1.375rem', '1.375rem'],
    ['--step-num', '3rem', '3rem'],
    ['--person-icon', '0.875rem', '0.875rem'],
    ['--journey-car', '1.875rem', '1.875rem'],
    ['--journey-end', '0.875rem', '0.875rem'],
  ])(
    'declares %s: %s in light mode, %s in dark mode, the same in both holiday themes',
    (name, light, dark) => {
      for (const holiday of ['default', 'christmas'] as const) {
        expect(tokensOf('light', holiday).get(name)).toBe(light);
        expect(tokensOf('dark', holiday).get(name)).toBe(dark);
      }
    },
  );

  it('gives an h3 no negative letter spacing and taller lines in Korean, Japanese and Chinese, as every heading', () => {
    const languages = parseCssBlocks(baseCss).find((block) =>
      block.declarations.has('--tracking-h2-sm'),
    );

    expect(languages?.path.at(-1)).toBe(':where(:lang(ko), :lang(ja), :lang(zh))');
    expect(languages?.declarations.get('--tracking-h3')).toBe('0');
    expect(languages?.declarations.get('--leading-h3')).toBe('1.55');
  });
});

// Epic PCAR-140 (PCAR-141): the shared classes of the redrawn route page, from the items "mới" of the Design System
// section of docs/specs/PCAR-140/design.md.
describe('routes.css (PCAR-140)', () => {
  const routeBlocks = parseCssBlocks(routesCss);
  const declarationsOf = (selector: string, ...media: string[]) =>
    routeBlocks.find(
      (candidate) =>
        candidate.path.join(' | ') === ['@layer components', ...media, selector].join(' | '),
    )?.declarations;

  const DESKTOP = '@media (min-width: 900px)';
  const MOTION = '@media (prefers-reduced-motion: no-preference)';
  const LINE = '.ld-step:not(:last-child)::before';

  // NFR9 and "Một cách ghi giá" of the plan: with display: block, Chromium and WebKit copy the price as two lines.
  it('puts "VND" on a line of its own with a line feed before it, not with display: block', () => {
    const lineFeed = declarationsOf('.ld-vnd__unit::before');

    expect(lineFeed?.get('content')).toBe("'\\A'");
    expect(lineFeed?.get('white-space')).toBe('pre');
    expect(declarationsOf('.ld-vnd__unit')?.has('display') ?? false).toBe(false);
  });

  it('never breaks the number of a price', () => {
    expect(declarationsOf('.ld-vnd__amount')?.get('white-space')).toBe('nowrap');
  });

  it('writes the number in the price style and "VND" in 13/18 600', () => {
    const amount = declarationsOf('.ld-vnd__amount');
    const price = declarationsOf('.ld-vnd');

    expect(amount?.get('font-size')).toBe('var(--text-price)');
    expect(amount?.get('font-weight')).toBe('var(--weight-extrabold)');
    expect(amount?.get('line-height')).toBe('var(--leading-price)');
    expect(price?.get('font-size')).toBe('var(--text-caption)');
    expect(price?.get('font-weight')).toBe('var(--weight-semibold)');
    expect(price?.get('line-height')).toBe('var(--leading-caption)');
  });

  // USR-ROUT02.18: on a white card the number is blue-text and "VND" ink-faint; elsewhere both take the colour of the
  // card, on-blue on a photo.
  it('colours a price only on a white card', () => {
    expect(declarationsOf('.ld-vnd')?.has('color')).toBe(false);
    expect(declarationsOf('.ld-vnd__amount')?.has('color')).toBe(false);
    expect(declarationsOf('.ld-fare .ld-vnd')?.get('color')).toBe('var(--ink-faint)');
    expect(declarationsOf('.ld-fare .ld-vnd__amount')?.get('color')).toBe('var(--blue-text)');
  });

  // NFR11: a number never breaks, so eight digits at 200% would be wider than the card of a phone.
  it('keeps the number of an enlarged text within the frame of a white card', () => {
    expect(declarationsOf('.ld-fares')?.get('container-type')).toBe('inline-size');
    expect(declarationsOf('.ld-fare .ld-vnd__amount')?.get('font-size')).toBe(
      'min(var(--text-price), 17cqi)',
    );
  });

  // USR-ROUT01.11, USR-TRIP01.10 (PCAR-144): the card of a route and of a day trip keeps its number of 16/22 700.
  it('keeps the size of the number on a photo card', () => {
    const amount = declarationsOf('.ld-route-card .ld-vnd__amount');

    expect(amount?.get('font-size')).toBe('var(--text-body)');
    expect(amount?.get('font-weight')).toBe('var(--weight-bold)');
    expect(amount?.get('line-height')).toBe('var(--leading-body-sm)');
    // The digits of the font as before: its tabular ones have a slashed zero (AC24).
    expect(amount?.get('font-variant-numeric')).toBe('normal');
    expect(declarationsOf('.ld-route-card__vnd')).toBeUndefined();
  });

  // USR-ROUT02.15
  it('draws the number of a step in a circle of --step-num, on-blue on blue', () => {
    const number = declarationsOf('.ld-step__num');

    expect(number?.get('width')).toBe('var(--step-num)');
    expect(number?.get('height')).toBe('var(--step-num)');
    expect(number?.get('background')).toBe('var(--blue)');
    expect(number?.get('color')).toBe('var(--on-blue)');
  });

  it('joins the steps with a dashed line of --sky, down when stacked and across from 900px', () => {
    expect(declarationsOf(LINE)?.get('border-left')).toBe('2px dashed var(--sky)');
    expect(declarationsOf(LINE, DESKTOP)?.get('border-top')).toBe('2px dashed var(--sky)');
    expect(declarationsOf(LINE, DESKTOP)?.get('border-left')).toBe('0');
  });

  it('spaces the steps 32px apart, and has nothing left of the steps with an icon', () => {
    expect(declarationsOf('.ld-steps')?.get('gap')).toBe('var(--space-8)');
    expect(routesCss).not.toContain('ld-steps__');
    expect(tokensOf('light', 'default').has('--step-icon')).toBe(false);
  });

  // NFR11 of PCAR-140: the French "supplémentaires" is wider than a phone once the reader enlarges the text (PCAR-150).
  it.each(['.ld-step__text', '.ld-checklist__item'])(
    'AC23 breaks a word of the admin that is wider than the column of %s',
    (selector) => {
      expect(declarationsOf(selector)?.get('overflow-wrap')).toBe('anywhere');
    },
  );

  // USR-ROUT02.13, .14 (PCAR-147): the frame of the route page. The tour page and the hourly car hire keep theirs (AC24).
  it('rules the columns of ld-checklist--ruled from edge to edge, and gives a single one the whole frame', () => {
    const CHECKLIST_600 = '@media (min-width: 600px)';

    expect(declarationsOf('.ld-checklist--ruled')?.get('padding')).toBe('0');
    expect(declarationsOf('.ld-checklist--ruled .ld-checklist__col')?.get('padding')).toBe(
      'var(--space-6)',
    );
    expect(
      declarationsOf('.ld-checklist--ruled .ld-checklist__col:only-child')?.get('grid-column'),
    ).toBe('1 / -1');
    expect(declarationsOf('.ld-checklist')?.get('padding')).toBe('var(--space-6)');
    expect(declarationsOf('.ld-checklist', CHECKLIST_600)?.get('grid-template-columns')).toBe(
      'repeat(2, minmax(0, 1fr))',
    );
  });

  // USR-ROUT02.18
  it('lifts ld-card by 3px with a larger shadow on hover, only when the device allows motion', () => {
    const hover = declarationsOf('.ld-card:hover', MOTION);

    expect(hover?.get('transform')).toBe('translateY(-3px)');
    expect(hover?.get('box-shadow')).toBe('var(--shadow-lg)');
    expect(declarationsOf('.ld-card:hover')).toBeUndefined();
  });

  it('draws the focus ring of the link of ld-card around the card, which the link covers', () => {
    expect(declarationsOf('.ld-card:has(.ld-card__link:focus-visible)')?.get('box-shadow')).toBe(
      'var(--focus-ring)',
    );
    expect(declarationsOf('.ld-card__link::after')?.get('position')).toBe('absolute');
    expect(declarationsOf('.ld-card__link::after')?.get('inset')).toBe('0');
  });

  it('gives the photo of ld-card a box of 16:10, the placeholder too', () => {
    expect(declarationsOf('.ld-card__media')?.get('aspect-ratio')).toBe('16 / 10');
  });

  it('lays the fares of ld-card in two even columns, one under the other when an amount is wider than its half', () => {
    expect(declarationsOf('.ld-fares')?.get('display')).toBe('flex');
    expect(declarationsOf('.ld-fares')?.get('flex-wrap')).toBe('wrap');
    expect(declarationsOf('.ld-fare')?.get('flex')).toBe('1 1 calc(50% - var(--space-1))');
    // No min-width: 0, as the width of its amount is what sends a fare to the next line.
    expect(declarationsOf('.ld-fare')?.has('min-width')).toBe(false);
  });
});

// Epic PCAR-104 (PCAR-107): the classes of the day trip page (USR-TRIP02) and the hourly car hire page (USR-TRIP03),
// from the items "mới" of the Design System section of docs/specs/PCAR-104/design.md. No new token: every colour is a
// token of tokens.css, so the contrast of each pair below is read from the declarations of trips.css itself.
describe('trips.css (PCAR-104)', () => {
  const tripBlocks = parseCssBlocks(tripsCss);
  const declarationsOf = (selector: string, ...media: string[]) =>
    tripBlocks.find(
      (candidate) =>
        candidate.path.join(' | ') === ['@layer components', ...media, selector].join(' | '),
    )?.declarations;

  /** The colour token a declaration of trips.css draws with, such as --blue-text of `inset 0 0 0 1px var(--blue-text)`. */
  function colourTokenOf(selector: string, property: string): string {
    const value = declarationsOf(selector)?.get(property);
    const token = value ? /var\((--[\w-]+)\)/.exec(value)?.[1] : undefined;
    if (!token) throw new Error(`trips.css draws no colour token in ${selector} { ${property} }`);
    return token;
  }

  // USR-TRIP03.10 of PCAR-140 (PCAR-144): the number keeps the h2-sm style of a price card, "VND" is ink-faint.
  it('writes the price of a package in the h2-sm style, with "VND" in ink-faint', () => {
    const price = declarationsOf('.ld-package .ld-vnd');
    const amount = declarationsOf('.ld-package .ld-vnd__amount');

    expect(price?.get('margin')).toBe('var(--space-3) 0 0');
    expect(price?.get('color')).toBe('var(--ink-faint)');
    expect(amount?.get('color')).toBe('var(--ink)');
    expect(amount?.get('font-size')).toBe('var(--text-h2-sm)');
    expect(amount?.get('line-height')).toBe('var(--leading-h2-sm)');
    expect(amount?.get('letter-spacing')).toBe('var(--tracking-h2-sm)');
    expect(amount?.get('font-variant-numeric')).toBe('normal');
  });

  const CHOICE = '.ld-choice__option';
  const CHOSEN = '.ld-choice__option:has(.ld-choice__input:checked)';
  const CONTROL = '.ld-field__control';
  const INVALID = ".ld-field__control[aria-invalid='true']";
  const ERROR = '.ld-field__error';
  const CARD = '.ld-booking';

  // USR-TRIP02.19, USR-TRIP03.19: the chosen pill is blue-strong 600 on blue-tint, in a 2px ring of blue-text, with a
  // check before its text, so the choice does not rest on colour alone (WCAG 1.4.1). Text at 4.5:1, the ring at 3:1
  // against the inside of the pill and the card around it (WCAG 1.4.11).
  it.each(COMBINATIONS)(
    'keeps the chosen ld-choice readable in %s mode with the %s holiday theme',
    (mode, holiday) => {
      const tokens = tokensOf(mode, holiday);
      const colour = (selector: string, property: string) =>
        resolveColor(tokens, colourTokenOf(selector, property));
      const pill = colour(CHOSEN, 'background');
      const ring = colour(CHOSEN, 'border-color');

      expect(contrast(colour(CHOSEN, 'color'), pill)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(ring, pill)).toBeGreaterThanOrEqual(3);
      expect(contrast(ring, colour(CARD, 'background'))).toBeGreaterThanOrEqual(3);
      expect(
        contrast(colour(CHOICE, 'color'), colour(CHOICE, 'background')),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  // USR-TRIP02.17: a date in the past draws a 2px edge of accent-text around the field, and under it an alert icon of
  // accent-text and a line of ink, on the surface of the booking card.
  it.each(COMBINATIONS)(
    'keeps the error of ld-field readable in %s mode with the %s holiday theme',
    (mode, holiday) => {
      const tokens = tokensOf(mode, holiday);
      const colour = (selector: string, property: string) =>
        resolveColor(tokens, colourTokenOf(selector, property));
      const card = colour(CARD, 'background');
      const edge = colour(INVALID, 'border-color');

      expect(contrast(edge, colour(CONTROL, 'background'))).toBeGreaterThanOrEqual(3);
      expect(contrast(edge, card)).toBeGreaterThanOrEqual(3);
      expect(contrast(colour(ERROR, 'color'), card)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour(`${ERROR} svg`, 'color'), card)).toBeGreaterThanOrEqual(3);
      expect(
        contrast(colour(CONTROL, 'color'), colour(CONTROL, 'background')),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  // A ring of 2px drawn as a 1px border plus a 1px inset shadow of the same colour, so choosing a pill or showing an
  // error moves nothing.
  it.each([
    [CHOSEN, 'var(--blue-text)'],
    [INVALID, 'var(--accent-text)'],
  ])('thickens the edge of %s to 2px without changing its size', (selector, colour) => {
    expect(declarationsOf(selector)?.get('border-color')).toBe(colour);
    expect(declarationsOf(selector)?.get('box-shadow')).toBe(`inset 0 0 0 1px ${colour}`);
  });

  it('shows the check of a pill only when it is chosen', () => {
    expect(declarationsOf(`${CHOICE} svg`)?.get('display')).toBe('none');
    expect(declarationsOf(`${CHOSEN} svg`)?.get('display')).toBe('block');
  });

  it('draws the focus ring around the pill of a focused radio, and keeps the 2px edge of a chosen one', () => {
    expect(
      declarationsOf('.ld-choice__option:has(.ld-choice__input:focus-visible)')?.get('box-shadow'),
    ).toBe('var(--focus-ring)');
    expect(
      declarationsOf('.ld-choice__option:has(.ld-choice__input:checked:focus-visible)')
        ?.get('box-shadow')
        ?.replace(/\s+/g, ' '),
    ).toBe('inset 0 0 0 1px var(--blue-text), var(--focus-ring)');
  });

  it('keeps the 2px edge of an invalid field under the focus ring', () => {
    expect(
      declarationsOf(`${INVALID}:focus-visible`)?.get('box-shadow')?.replace(/\s+/g, ' '),
    ).toBe('inset 0 0 0 1px var(--accent-text), var(--focus-ring)');
  });

  it.each([CHOICE, CONTROL])('makes %s as tall as --control-md', (selector) => {
    expect(declarationsOf(selector)?.get('min-height')).toBe('var(--control-md)');
  });

  // USR-TRIP02.18: on the solid surface of the booking card there is no glass for liquid-sheen to light up.
  it('draws the buttons of ld-stepper--solid on bg-alt with a line edge, not liquid-sheen', () => {
    const buttons = declarationsOf('.ld-stepper--solid .ld-stepper__btn');

    expect(buttons?.get('background')).toBe('var(--bg-alt)');
    expect(buttons?.get('border-color')).toBe('var(--line)');
  });

  // USR-TRIP02.9–.11: the time of a row is 15/20 700 blue-text with figures of one width, so the times line up.
  it('draws the time of an itinerary row in blue-text with tabular figures', () => {
    const time = declarationsOf('.ld-timeline__time');

    expect(time?.get('color')).toBe('var(--blue-text)');
    expect(time?.get('font-size')).toBe('var(--text-label)');
    expect(time?.get('font-weight')).toBe('var(--weight-bold)');
    expect(time?.get('font-variant-numeric')).toBe('tabular-nums');
  });

  it('gives a row of free text a hollow dot and a row of a place a solid one', () => {
    expect(declarationsOf('.ld-timeline__item--note::before')?.get('border')).toBe(
      '2px solid var(--blue-text)',
    );
    expect(declarationsOf('.ld-timeline__item--place::before')).toBeUndefined();
  });

  // USR-TRIP03.8: one column of car blocks under 600px, two even columns from 600px, so a package with only a 4-seat
  // price keeps the size of one column on the left.
  it('lays the cars of ld-package in one column under 600px and two even ones from 600px', () => {
    expect(declarationsOf('.ld-package__cars')?.get('grid-template-columns')).toBe(
      'minmax(0, 1fr)',
    );
    expect(
      declarationsOf('.ld-package__cars', '@media (min-width: 600px)')?.get(
        'grid-template-columns',
      ),
    ).toBe('repeat(2, minmax(0, 1fr))');
  });
});

// Epic PCAR-152 (PCAR-155): the floating contact button and the app chooser (USR-BOOK01) of every page, and the shared
// classes of the information pages (USR-INFO01–05), from the items "mới" of the Design System section of
// docs/specs/PCAR-152/design.md.
describe('floating button, app chooser and information pages (PCAR-152)', () => {
  const blocks = [componentsCss, chooserCss, infoCss].flatMap((css) => parseCssBlocks(css));
  const declarationsOf = (selector: string, ...media: string[]) =>
    blocks.find(
      (candidate) =>
        candidate.path.join(' | ') === ['@layer components', ...media, selector].join(' | '),
    )?.declarations;

  const DESKTOP = '@media (min-width: 900px)';
  const PHONE = '@media (max-width: 899px)';

  /** The colour token that a declaration draws with. */
  function colourTokenOf(selector: string, property: string): string {
    const value = declarationsOf(selector)?.get(property);
    const token = value ? /var\((--[\w-]+)\)/.exec(value)?.[1] : undefined;
    if (!token) throw new Error(`no colour token in ${selector} { ${property} }`);
    return token;
  }

  it.each<[string, string]>([
    ['--chat-wechat', '#07c160'],
    ['--text-prose', '1.0625rem'],
    ['--leading-prose', '1.75rem'],
    ['--chooser-w', '23.75rem'],
    ['--chooser-max-h', '41.25rem'],
    ['--chooser-row', '3.25rem'],
    ['--chooser-dot', '2.25rem'],
    ['--qr-w', '8.75rem'],
    ['--qr-w-sm', '7.5rem'],
    ['--qr-w-lg', '10rem'],
    ['--channel-h', '4.75rem'],
  ])('declares %s: %s, the same in the four combinations', (name, value) => {
    for (const [mode, holiday] of COMBINATIONS) {
      expect(tokensOf(mode, holiday).get(name)).toBe(value);
    }
  });

  it('gives the text of an article taller lines in Korean, Japanese and Chinese, as every text', () => {
    const languages = parseCssBlocks(baseCss).find((block) =>
      block.declarations.has('--leading-body'),
    );

    expect(languages?.declarations.get('--leading-prose')).toBe('1.75');
  });

  // The page behind a class with no background of its own is --bg. Each pair: the text, then what it lies on.
  const PAGE = '--bg';
  const TEXTS: [string, string][] = [
    ['.ld-chatfab', '.ld-chatfab'],
    ['.ld-chatfab', '.ld-chatfab:hover'],
    ['.ld-chooser__title', '.ld-chooser'],
    ['.ld-chooser__intro', '.ld-chooser'],
    ['.ld-chooser__label', '.ld-chooser'],
    ['.ld-chooser__row', '.ld-chooser'],
    ['.ld-chooser__row', '.ld-chooser__row:hover'],
    ['.ld-chooser__row', '.ld-chooser__row--suggested'],
    ['.ld-chooser__id', '.ld-chooser'],
    ['.ld-chooser__id', '.ld-chooser__row:hover'],
    ['.ld-chooser__id', '.ld-chooser__row--suggested'],
    ['.ld-chooser__hint', '.ld-chooser__wechat'],
    ['.ld-chooser__scan', '.ld-chooser__wechat'],
    ['.ld-copyid', '.ld-chooser__wechat'],
    ['.ld-copyid', '.ld-channel'],
    ['.ld-breadcrumb', PAGE],
    ['.ld-breadcrumb__link:hover', PAGE],
    ['.ld-trust-strip__title', '.ld-trust-strip'],
    ['.ld-trust-strip__text', '.ld-trust-strip'],
    ['.ld-channel', '.ld-channel'],
    ['.ld-channel__id', '.ld-channel'],
    ['.ld-faq__chip', '.ld-faq__chip'],
    ['.ld-faq__chip:hover', '.ld-faq__chip'],
    ['.ld-faq__question', PAGE],
    ['.ld-faq__question:hover', PAGE],
    ['.ld-faq__answer', PAGE],
    ['.ld-faq__answer a', PAGE],
    ['.ld-docs__link', '.ld-docs'],
    [".ld-docs__link[aria-current='page']", ".ld-docs__link[aria-current='page']"],
    ['.ld-toc__title', PAGE],
    ['.ld-toc__link', PAGE],
    ['.ld-toc__link:hover', PAGE],
    ['.ld-prose', PAGE],
    ['.ld-prose a', PAGE],
    // The cards of "How booking works" and the note of a policy
    ['.ld-prose a', '.ld-channel'],
    ['.ld-prose a', '.ld-note'],
    ['.ld-note', '.ld-note'],
  ];
  // WCAG 1.4.11: an icon that says what a control does.
  const ICONS_ON: [string, string][] = [
    ['.ld-chooser__end', '.ld-chooser'],
    ['.ld-chooser__end', '.ld-chooser__row:hover'],
    ['.ld-chooser__end', '.ld-chooser__row--suggested'],
    ['.ld-channel__end', '.ld-channel'],
    ['.ld-trust-strip__icon', '.ld-trust-strip__icon'],
    ['.ld-faq__mark', '.ld-faq__mark'],
    ['.ld-faq__item[open] .ld-faq__mark', '.ld-faq__item[open] .ld-faq__mark'],
    ['.ld-map__pin', '.ld-map'],
  ];

  it.each(COMBINATIONS)(
    'AC27 meets WCAG AA for every text and icon of the new classes in %s mode with the %s holiday theme',
    (mode, holiday) => {
      const tokens = tokensOf(mode, holiday);
      const failing = [
        ...TEXTS.map((pair) => ({ pair, minimum: 4.5 })),
        ...ICONS_ON.map((pair) => ({ pair, minimum: 3 })),
      ]
        .map(({ pair: [text, behind], minimum }) => ({
          pair: `${text} on ${behind}`,
          ratio: contrast(
            resolveColor(tokens, colourTokenOf(text, 'color')),
            resolveColor(tokens, behind === PAGE ? PAGE : colourTokenOf(behind, 'background')),
          ),
          minimum,
        }))
        .filter(({ ratio, minimum }) => ratio < minimum);

      expect(failing).toEqual([]);
    },
  );

  // USR-BOOK01.1
  it('keeps the floating button 56px tall in the corner, round under 900px with its name for screen readers', () => {
    const button = declarationsOf('.ld-chatfab');

    expect(button?.get('position')).toBe('fixed');
    expect(button?.get('height')).toBe('var(--control-lg)');
    expect(button?.get('right')).toBe('var(--space-4)');
    expect(button?.get('bottom')).toBe('calc(var(--space-4) + env(safe-area-inset-bottom))');
    expect(declarationsOf('.ld-chatfab', DESKTOP)?.get('right')).toBe('var(--space-6)');
    expect(declarationsOf('.ld-chatfab', DESKTOP)?.get('bottom')).toBe('var(--space-6)');
    expect(declarationsOf('.ld-chatfab', PHONE)?.get('width')).toBe('var(--control-lg)');
    expect(declarationsOf('.ld-chatfab__label', PHONE)?.get('clip-path')).toBe('inset(50%)');
    expect(declarationsOf('.ld-chatfab__label', PHONE)?.has('display')).toBe(false);
  });

  // USR-BOOK01.8
  it('opens the chooser as a sheet over a scrim under 900px, and above the button from 900px', () => {
    expect(declarationsOf('.ld-chooser')?.get('max-height')).toBe('86dvh');
    expect(declarationsOf('.ld-chooser')?.get('overflow-y')).toBe('auto');
    expect(declarationsOf('.ld-chooser', DESKTOP)?.get('width')).toBe('var(--chooser-w)');
    expect(declarationsOf('.ld-chooser', DESKTOP)?.get('max-height')).toBe(
      'min(var(--chooser-max-h), 100dvh - 7rem)',
    );
    expect(declarationsOf('.ld-chooser__scrim')?.get('background')).toBe('var(--scrim)');
    expect(declarationsOf('.ld-chooser__scrim', DESKTOP)?.get('display')).toBe('none');
    // --dur-base is 0 when the device asks for less motion, so the chooser is there at once.
    expect(declarationsOf('.ld-chooser')?.get('animation')).toContain('var(--dur-base)');
  });

  it.each([
    ['.ld-chooser__row', 'var(--chooser-row)'],
    ['.ld-chooser__row--suggested', 'var(--space-16)'],
    ['.ld-channel', 'var(--channel-h)'],
    ['.ld-faq__chip', 'var(--tap-min)'],
    ['.ld-faq__question', 'var(--space-16)'],
    ['.ld-docs__link', 'var(--tap-min)'],
  ])('AC27 makes %s at least %s tall', (selector, height) => {
    expect(declarationsOf(selector)?.get('min-height')).toBe(height);
  });

  // "Không cắt chữ (AC27)" of the design: a long number or ID wraps, and the chips and the policies take more lines.
  it.each(['.ld-chooser__id', '.ld-channel__id', '.ld-copyid', '.ld-prose', '.ld-faq__question'])(
    'AC27 breaks a long word of %s rather than cut it',
    (selector) => {
      expect(declarationsOf(selector)?.get('overflow-wrap')).toBe('anywhere');
    },
  );

  it('AC27 never cuts a text with an ellipsis nor scrolls a row sideways', () => {
    expect(infoCss).not.toMatch(/ellipsis|nowrap|overflow-x/);
    for (const selector of ['.ld-faq__nav', '.ld-docs']) {
      expect(declarationsOf(selector)?.get('flex-wrap')).toBe('wrap');
    }
  });

  // USR-BOOK01.6, USR-INFO02.5: a WeChat code is taller than wide; it keeps its whole picture on white, to be scanned.
  it('draws the WeChat code whole, on white', () => {
    expect(resolveColor(tokensOf('dark', 'default'), colourTokenOf('.ld-qr', 'background'))).toBe(
      '#ffffff',
    );
    expect(declarationsOf('.ld-qr')?.get('width')).toBe('var(--qr-w)');
    expect(declarationsOf('.ld-qr img')?.get('height')).toBe('auto');
    expect(declarationsOf('.ld-channel .ld-qr')?.get('width')).toBe('var(--qr-w-sm)');
    expect(declarationsOf('.ld-channel .ld-qr', '@media (min-width: 600px)')?.get('width')).toBe(
      'var(--qr-w-lg)',
    );
  });

  // USR-INFO05.5
  it('writes an article in 17/28 from 900px and 16/26 below, at most 68 characters wide', () => {
    expect(declarationsOf('.ld-prose')?.get('max-width')).toBe('68ch');
    expect(declarationsOf('.ld-prose')?.get('font-size')).toBe('var(--text-body)');
    expect(declarationsOf('.ld-prose')?.get('line-height')).toBe('var(--leading-body)');
    expect(declarationsOf('.ld-prose', DESKTOP)?.get('font-size')).toBe('var(--text-prose)');
    expect(declarationsOf('.ld-prose', DESKTOP)?.get('line-height')).toBe('var(--leading-prose)');
  });

  it('shows the table of contents only from 900px', () => {
    expect(declarationsOf('.ld-toc')?.get('display')).toBe('none');
    expect(declarationsOf('.ld-toc', DESKTOP)?.get('display')).toBe('block');
  });
});

// The plan of PCAR-152: only the seven information pages import info.css.
describe('info.css (PCAR-152)', () => {
  it.each([
    ['the home page', '(marketing)/page.tsx'],
    ['the route pages', 'routes/layout.tsx'],
    ['the day trip pages', 'day-trips/layout.tsx'],
    ['the hourly car hire page', 'hourly-car-hire/layout.tsx'],
  ])('is not loaded by %s', (_page, entry) => {
    const css = cssReachedFrom(
      ['layout.tsx', entry].map((file) =>
        fileURLToPath(new URL(`../app/[locale]/${file}`, import.meta.url)),
      ),
      fileURLToPath(new URL('../', import.meta.url)),
    );

    expect(css.length).toBeGreaterThan(0);
    expect(css.filter((file) => file.endsWith('info.css'))).toEqual([]);
  });
});

// Epic PCAR-154: the three text styles of the page of the cars (USR-FLT01.5, .7) and of the drivers (USR-FLT02.6).
describe('fleet.css (PCAR-154)', () => {
  const blocks = parseCssBlocks(fleetCss);
  const declarationsOf = (...path: string[]) =>
    blocks.find((candidate) => candidate.path.join(' | ') === path.join(' | '))?.declarations;
  const DESKTOP = '@media (min-width: 900px)';

  /** The value of a declaration of a class, its token read from fleet.css or tokens.css. */
  function valueOf(selector: string, property: string, ...media: string[]): string | undefined {
    const value = declarationsOf('@layer components', ...media, selector)?.get(property);
    const token = value ? /^var\((--[\w-]+)\)$/.exec(value)?.[1] : undefined;
    if (!token) return value;
    return declarationsOf('@layer tokens', ROOT)?.get(token) ?? themeBlock(ROOT).get(token);
  }

  // The sizes in rem: 20/24 then 24/28, 22/28, 18/27 then 20/30.
  it.each<[string, string[], string | undefined, string | undefined]>([
    ['.ld-figure', [], '1.25rem', '1.5rem'],
    ['.ld-figure', [DESKTOP], '1.5rem', '1.75rem'],
    ['.ld-from-price', [], '1.375rem', '1.75rem'],
    ['.ld-quote', [], '1.125rem', '1.6875rem'],
    ['.ld-quote', [DESKTOP], '1.25rem', '1.875rem'],
  ])('writes %s %s in %s/%s', (selector, media, size, line) => {
    expect(valueOf(selector, 'font-size', ...media)).toBe(size);
    expect(valueOf(selector, 'line-height', ...media)).toBe(line);
  });

  it.each([
    ['.ld-figure', '800'],
    ['.ld-from-price', '800'],
    ['.ld-quote', '600'],
  ])('writes %s in weight %s', (selector, weight) => {
    expect(valueOf(selector, 'font-weight')).toBe(weight);
  });

  it('gives Korean, Japanese and Chinese no negative letter spacing and a quote taller lines, as every text', () => {
    const languages = declarationsOf('@layer base', ':where(:lang(ko), :lang(ja), :lang(zh))');

    expect(Object.fromEntries(languages ?? [])).toEqual({
      '--tracking-figure': '0',
      '--tracking-from-price': '0',
      '--tracking-quote': '0',
      '--leading-quote': '1.75',
      '--leading-quote-sm': '1.75',
    });
  });

  // The number of a stat lies on the --surface of its box, the price and the quote on the page.
  it.each(COMBINATIONS)('meets WCAG AA in %s mode with the %s holiday theme', (mode, holiday) => {
    const tokens = tokensOf(mode, holiday);
    const failing = (
      [
        ['.ld-figure', '--surface'],
        ['.ld-from-price', '--bg'],
        ['.ld-quote', '--bg'],
      ] as const
    )
      .map(([selector, behind]) => {
        const color = declarationsOf('@layer components', selector)?.get('color') ?? '';
        const token = /^var\((--[\w-]+)\)$/.exec(color)?.[1] ?? '';
        return {
          selector,
          ratio: contrast(resolveColor(tokens, token), resolveColor(tokens, behind)),
        };
      })
      .filter(({ ratio }) => ratio < 4.5);

    expect(failing).toEqual([]);
  });

  it('adds no colour of its own to the design system', () => {
    const names = blocks.flatMap((block) => [...block.declarations.keys()]);

    expect(
      names.filter((name) => name.startsWith('--') && !/^--(text|leading|tracking)-/.test(name)),
    ).toEqual([]);
  });

  // NFR2 of PCAR-154: the pages that were there first carry none of it.
  it.each([
    ['the home page', '(marketing)/page.tsx'],
    ['the route pages', 'routes/layout.tsx'],
    ['the day trip pages', 'day-trips/layout.tsx'],
    ['the hourly car hire page', 'hourly-car-hire/layout.tsx'],
    ['the policy pages', '(policies)/layout.tsx'],
  ])('is not loaded by %s', (_page, entry) => {
    const css = cssReachedFrom(
      ['layout.tsx', entry].map((file) =>
        fileURLToPath(new URL(`../app/[locale]/${file}`, import.meta.url)),
      ),
      fileURLToPath(new URL('../', import.meta.url)),
    );

    expect(css.length).toBeGreaterThan(0);
    expect(css.filter((file) => file.endsWith('fleet.css'))).toEqual([]);
  });
});

// The plan of PCAR-104: only the layouts of /{locale}/day-trips and /{locale}/hourly-car-hire import trips.css, after
// routes.css. With inline CSS (ADR-0007) the route list and the route pages do not carry it.
describe('CSS of the route pages (PCAR-104)', () => {
  it('does not load trips.css', () => {
    const routeCss = cssReachedFrom(
      [
        fileURLToPath(new URL('../app/[locale]/layout.tsx', import.meta.url)),
        fileURLToPath(new URL('../app/[locale]/routes/layout.tsx', import.meta.url)),
      ],
      fileURLToPath(new URL('../', import.meta.url)),
    );

    expect(routeCss.some((file) => file.replace(/\\/g, '/').endsWith('/styles/routes.css'))).toBe(
      true,
    );
    expect(
      routeCss.filter((file) => file.replace(/\\/g, '/').endsWith('/styles/trips.css')),
    ).toEqual([]);
  });

  it.each(['base.css', 'components.css', 'routes.css'])('%s does not @import trips.css', (file) => {
    expect(readText(`./${file}`)).not.toMatch(/@import[^;]*trips\.css/);
  });
});

// NFR4 of PCAR-8: on /en the CSS loaded before the load event is 30 KB or less once compressed. With inline CSS
// (ADR-0007) the CSS of a page is every stylesheet its layout and page import, so this follows the imports of the home
// page and compresses them. The source is larger than the minified CSS of the build, so the real size is below this.
describe('CSS of the home page (NFR4 of PCAR-8)', () => {
  const srcRoot = fileURLToPath(new URL('../', import.meta.url));
  const homeCss = cssReachedFrom(
    [
      fileURLToPath(new URL('../app/[locale]/layout.tsx', import.meta.url)),
      fileURLToPath(new URL('../app/[locale]/(marketing)/page.tsx', import.meta.url)),
    ],
    srcRoot,
  );

  it('loads the three stylesheets of the design system', () => {
    const names = homeCss.map((file) => file.replace(/\\/g, '/').split('/').at(-1));

    expect(names).toEqual(expect.arrayContaining(['tokens.css', 'base.css', 'components.css']));
  });

  it('does not load routes.css, which only the route list and the route pages import', () => {
    expect(
      homeCss.filter((file) => file.replace(/\\/g, '/').endsWith('/styles/routes.css')),
    ).toEqual([]);
  });

  it('does not load trips.css, which only the day trip and the hourly car hire pages import', () => {
    expect(
      homeCss.filter((file) => file.replace(/\\/g, '/').endsWith('/styles/trips.css')),
    ).toEqual([]);
  });

  // The chooser comes after the page has loaded, with its script (NFR1 of PCAR-152).
  it('does not carry the classes of the app chooser, which chooser.css has for chat-sheet.tsx', () => {
    expect(componentsCss).not.toMatch(/\.ld-chooser[\w-]* \{/);
    expect(readText('../features/chat-chooser/components/chat-sheet.tsx')).toContain(
      "import '~/styles/chooser.css';",
    );
  });

  it('stays within 30 KB once compressed', () => {
    const css = homeCss.map((file) => readFileSync(file, 'utf8')).join('\n');

    expect(gzipSync(css).byteLength).toBeLessThanOrEqual(30_000);
  });
});

describe('docs/design-system/web.md', () => {
  it('lists every token of tokens.css and fleet.css', () => {
    const tokens = [
      ...new Set(
        [...tokenBlocks, ...parseCssBlocks(fleetCss)].flatMap((block) => [
          ...block.declarations.keys(),
        ]),
      ),
    ].filter((name) => name.startsWith('--'));

    expect(tokens.filter((name) => !catalogue.includes(`\`${name}\``))).toEqual([]);
  });

  it.each([
    ['components.css', componentsCss],
    ['routes.css', routesCss],
    ['trips.css', tripsCss],
    ['info.css', infoCss],
    ['fleet.css', fleetCss],
    ['chooser.css', chooserCss],
  ])('lists every ld-* class of %s', (_file, css) => {
    const classes = [...new Set([...css.matchAll(/\.(ld-[\w-]+)/g)].map(([, name]) => name ?? ''))];

    expect(classes.filter((name) => !catalogue.includes(`\`${name}\``))).toEqual([]);
  });

  it('lists every icon of icon.tsx by its name', () => {
    expect(ICON_NAMES.filter((name) => !catalogue.includes(`\`${name}\``))).toEqual([]);
  });
});
