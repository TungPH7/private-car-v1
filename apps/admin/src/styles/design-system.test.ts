import { describe, expect, it } from 'vitest';

import componentsCss from '@/styles/components.css?raw';
import globalCss from '@/styles/global.css?raw';
import tokensCss from '@/styles/tokens.css?raw';
import adminDoc from '../../../../docs/design-system/admin.md?raw';

// Integrity checks of the "Lantern Drivers Admin" design system (PCAR-10). jsdom cannot lay out or paint, so these
// tests read the stylesheets as text and check the contract between them: every token a rule reads is declared, the
// four theme blocks of ADR-0003 exist, and the self-hosted Zalando Sans is wired to files that ship with the app.

const fontFiles = Object.keys(
  import.meta.glob('../assets/fonts/zalando-sans/*', { query: '?url' }),
);
const textureFiles = Object.keys(import.meta.glob('../assets/textures/*', { query: '?url' }));

const DECLARATION_RE = /(--[a-z0-9-]+)\s*:/g;
const USAGE_RE = /var\(\s*(--[a-z0-9-]+)/g;

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function namesOf(css: string, pattern: RegExp): Set<string> {
  return new Set([...stripComments(css).matchAll(pattern)].map((match) => match[1] ?? ''));
}

// The body of the first rule whose selector list is exactly `selector`.
function blockOf(css: string, selector: string): string {
  const source = stripComments(css);
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(source);
  if (!match?.[1]) throw new Error(`No rule for ${selector}`);
  return match[1];
}

function fontFaces(css: string): string[] {
  return [...stripComments(css).matchAll(/@font-face\s*\{([^}]*)\}/g)].map(
    (match) => match[1] ?? '',
  );
}

const ROOT = ':root';
const DARK = ":root[data-mode='dark']";
const CHRISTMAS = ":root[data-holiday='christmas']";
const CHRISTMAS_DARK = ":root[data-holiday='christmas'][data-mode='dark']";

type Rgb = readonly [red: number, green: number, blue: number];

const HEX_RE = /#[0-9a-f]{3,8}\b/gi;

function parseHex(hex: string): { color: Rgb; alpha: number } {
  const digits = hex.slice(1);
  const long = digits.length < 6 ? [...digits].map((digit) => digit + digit).join('') : digits;
  const at = (start: number) => Number.parseInt(long.slice(start, start + 2), 16);
  return { color: [at(0), at(2), at(4)], alpha: long.length === 8 ? at(6) / 255 : 1 };
}

/** `top`, a colour with its alpha, painted over an opaque colour. */
function over(top: string, bottom: Rgb): Rgb {
  const { color, alpha } = parseHex(top);
  const mix = (index: 0 | 1 | 2) => color[index] * alpha + bottom[index] * (1 - alpha);
  return [mix(0), mix(1), mix(2)];
}

/** What the glass makes of a colour behind it: the saturate() and brightness() of --blur (CSS Filter Effects). */
function throughBlur(blur: string, [red, green, blue]: Rgb): Rgb {
  const saturate = Number(/saturate\((\d+)%\)/.exec(blur)?.[1] ?? 100) / 100;
  const brightness = Number(/brightness\(([\d.]+)\)/.exec(blur)?.[1] ?? 1);
  const grey = 0.213 * red + 0.715 * green + 0.072 * blue;
  const channel = (value: number) =>
    Math.min(255, Math.max(0, grey + (value - grey) * saturate)) * brightness;
  return [channel(red), channel(green), channel(blue)];
}

function luminance(color: Rgb): number {
  const linear = (value: number) =>
    value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(color[0]) + 0.7152 * linear(color[1]) + 0.0722 * linear(color[2]);
}

function contrast(one: Rgb, other: Rgb): number {
  const [high, low] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

describe('tokens.css', () => {
  const rootTokens = namesOf(blockOf(tokensCss, ROOT), DECLARATION_RE);

  it('declares the colours, type scale, radii, shadows, glass and layout tokens of design.md on :root', () => {
    const expected = [
      '--bg',
      '--wall',
      '--ink',
      '--ink-2',
      '--muted',
      '--accent',
      '--accent-text',
      '--accent-soft',
      '--accent-grad',
      '--glass',
      '--glass-hi',
      '--glass-solid',
      '--card',
      '--card-2',
      '--card-3',
      '--line',
      '--line-2',
      '--good',
      '--good-soft',
      '--bad',
      '--bad-soft',
      '--on',
      '--orb-1',
      '--orb-2',
      '--orb-3',
      '--orb-4',
      '--orb-5',
      '--font-sans',
      '--fs-2xs',
      '--fs-xs',
      '--fs-sm',
      '--fs-md',
      '--fs-base',
      '--fs-lg',
      '--fs-xl',
      '--fs-2xl',
      '--fs-3xl',
      '--fs-4xl',
      '--fs-display',
      '--gap',
      '--r-sm',
      '--r-md',
      '--r-lg',
      '--r-xl',
      '--r-pill',
      '--glow',
      '--shadow',
      '--shadow-lg',
      '--blur',
      '--grain',
      '--side-w',
      '--side-rail',
      '--max',
      '--ease',
    ];
    expect([...expected].filter((name) => !rootTokens.has(name))).toEqual([]);
  });

  it('has one block for each of the four combinations of data-mode and data-holiday (ADR-0003)', () => {
    for (const selector of [ROOT, DARK, CHRISTMAS, CHRISTMAS_DARK]) {
      expect(() => blockOf(tokensCss, selector)).not.toThrow();
    }
  });

  it('redeclares in the theme blocks only tokens that :root declares', () => {
    for (const selector of [DARK, CHRISTMAS, CHRISTMAS_DARK]) {
      const orphans = [...namesOf(blockOf(tokensCss, selector), DECLARATION_RE)].filter(
        (name) => !rootTokens.has(name),
      );
      expect(orphans, selector).toEqual([]);
    }
  });

  it('changes only the glowing orbs in the holiday blocks: the accent stays blue', () => {
    for (const selector of [CHRISTMAS, CHRISTMAS_DARK]) {
      const names = [...namesOf(blockOf(tokensCss, selector), DECLARATION_RE)];
      expect(names.length, selector).toBeGreaterThan(0);
      expect(
        names.filter((name) => !name.startsWith('--orb-')),
        selector,
      ).toEqual([]);
    }
  });

  it('gives the dark mode its own wall, orbs, ink and glass', () => {
    const dark = namesOf(blockOf(tokensCss, DARK), DECLARATION_RE);
    for (const name of [
      '--bg',
      '--wall',
      '--ink',
      '--muted',
      '--accent',
      '--glass',
      '--blur',
      '--orb-1',
    ]) {
      expect(dark.has(name), name).toBe(true);
    }
  });

  it('points the glass grain at the texture made for this app, not a texture of cirrel', () => {
    expect(blockOf(tokensCss, ROOT)).toMatch(
      /--grain:\s*url\(['"]?\.\.\/assets\/textures\/glass-grain\.png['"]?\)/,
    );
    expect(textureFiles).toContain('../assets/textures/glass-grain.png');
    expect(tokensCss).not.toMatch(/[/'"(]grain\.png/);
  });
});

describe('the stylesheets that read tokens', () => {
  const declared = new Set([
    ...namesOf(tokensCss, DECLARATION_RE),
    ...namesOf(globalCss, DECLARATION_RE),
    ...namesOf(componentsCss, DECLARATION_RE),
  ]);

  it.each([
    ['components.css', componentsCss],
    ['global.css', globalCss],
    ['tokens.css', tokensCss],
  ])('%s reads no undeclared token', (_name, css) => {
    expect([...namesOf(css, USAGE_RE)].filter((name) => !declared.has(name))).toEqual([]);
  });

  it('holds no colour outside tokens.css', () => {
    expect(stripComments(componentsCss)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(stripComments(globalCss)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('global.css', () => {
  const faces = fontFaces(globalCss);

  it('declares the cascade layers of ADR-0003 in order', () => {
    expect(stripComments(globalCss)).toMatch(
      /@layer\s+reset,\s*tokens,\s*base,\s*components,\s*utilities\s*;/,
    );
  });

  it('self-hosts three faces of Zalando Sans: latin, latin-ext and vietnamese', () => {
    expect(faces).toHaveLength(3);
    for (const face of faces) {
      expect(face).toMatch(/font-family:\s*['"]Zalando Sans['"]/);
      expect(face).toMatch(/font-weight:\s*400 800/);
      expect(face).toMatch(/font-display:\s*swap/);
      expect(face).toMatch(/unicode-range:\s*U\+/);
    }
  });

  it('loads every face from a relative url of a woff2 that ships with the app', () => {
    const urls = faces.map((face) => /url\(['"]?([^'")]+)['"]?\)/.exec(face)?.[1] ?? '');
    expect(
      urls.every(
        (url) => url.startsWith('../assets/fonts/zalando-sans/') && url.endsWith('.woff2'),
      ),
    ).toBe(true);
    for (const url of urls) expect(fontFiles).toContain(url);
  });

  it('keeps the unicode ranges of the Google Fonts CSS2 API', () => {
    const ranges = faces.map((face) =>
      /unicode-range:\s*([^;]+);/.exec(face)?.[1]?.replace(/\s+/g, ' ').trim(),
    );
    expect(ranges).toContain(
      'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    );
    expect(ranges).toContain(
      'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB',
    );
  });

  it('never reaches Google for a font', () => {
    for (const css of [globalCss, tokensCss, componentsCss]) {
      expect(css).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    }
  });

  it('ships the licence of the font next to its files', () => {
    expect(fontFiles).toContain('../assets/fonts/zalando-sans/OFL.txt');
  });
});

describe('components.css', () => {
  it.each([
    '.side',
    '.nav-item',
    '.top',
    '.card',
    '.btn',
    '.icon-btn',
    '.switch',
    '.pill',
    '.ptile',
    '.input',
    '.seg',
    '.shell',
    '.page-head',
    '.drawer',
    '.account',
    '.menu',
  ])('styles %s', (selector) => {
    const escaped = selector.replace('.', '\\.');
    expect(stripComments(componentsCss)).toMatch(new RegExp(`${escaped}(?![\\w-])[^{]*\\{`));
  });

  // The components the new pages of PCAR-52 share (design.md of PCAR-52, Design System, app admin, the "mới" rows).
  it.each([
    '.tabs',
    '.tabs__tab',
    '.tabs__panel',
    '.textarea',
    '.select',
    '.field__suffix',
    '.field__counter',
    '.upload',
    '.upload__preview',
    '.rows',
    '.rows__item',
    '.btn--danger',
    '.btn--flat',
    '.dialog',
    '.skeleton',
    '.alert-summary',
  ])('styles %s (PCAR-52)', (selector) => {
    const escaped = selector.replace('.', '\\.');
    expect(stripComments(componentsCss)).toMatch(new RegExp(`${escaped}(?![\\w-])[^{]*\\{`));
  });

  // The save bar of the forms of PCAR-152 (ADM-INFO02.9).
  it('keeps .save-bar at the foot of the window, on a surface its words read on', () => {
    const bar = blockOf(componentsCss, '.save-bar');
    expect(bar).toMatch(/position:\s*sticky/);
    expect(bar).toMatch(/bottom:[^;]*env\(safe-area-inset-bottom\)/);
    expect(bar).toMatch(/background-color:\s*var\(--glass-solid\)/);
    // After .glass, which it is drawn with and which would make it position: relative again.
    const css = stripComments(componentsCss);
    expect(css.indexOf('.save-bar {')).toBeGreaterThan(css.indexOf('.glass,'));
  });

  it('stops a focused field above .save-bar', () => {
    expect(blockOf(componentsCss, ':root:has(.save-bar)')).toMatch(/scroll-padding-bottom:/);
  });

  it('shapes .textarea and .select like .input: the same field radius, focus ring and error state', () => {
    const css = stripComments(componentsCss);
    for (const selector of ['textarea', 'select']) {
      expect(css, selector).toMatch(new RegExp(`\\.${selector}\\s*[,{][^}]*`));
      expect(css, `${selector} focus`).toMatch(new RegExp(`\\.${selector}:focus`));
      expect(css, `${selector} invalid`).toMatch(
        new RegExp(`\\.${selector}\\[aria-invalid='true'\\]`),
      );
    }
  });

  it('paints the danger button with bad and bad-soft, never the accent', () => {
    const danger = blockOf(componentsCss, '.btn--danger');
    expect(danger).toMatch(/var\(--bad-soft\)/);
    expect(danger).toMatch(/var\(--bad\)/);
    expect(danger).not.toMatch(/accent/);
  });

  it('dims the page behind .dialog like the drawer', () => {
    expect(blockOf(componentsCss, '.dialog::backdrop')).toMatch(/var\(--scrim\)/);
  });

  it('stills the skeleton when the device asks for reduced motion', () => {
    expect(blockOf(componentsCss, '.skeleton')).toMatch(/animation:/);
    expect(stripComments(componentsCss)).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.skeleton\s*\{\s*animation:\s*none;/,
    );
  });

  it('styles the wall and the orbs behind the glass (ADM-SET01.18)', () => {
    expect(stripComments(componentsCss)).toMatch(/\.backdrop\s*\{[^}]*var\(--wall\)/);
  });

  it('falls back to a solid surface without backdrop-filter or with reduced transparency', () => {
    expect(componentsCss).toMatch(/@supports not \(backdrop-filter: blur\(1px\)\)/);
    expect(componentsCss).toMatch(/prefers-reduced-transparency: reduce/);
  });

  it('sits in the components layer', () => {
    expect(stripComments(componentsCss).trimStart()).toMatch(/^@layer components\s*\{/);
  });
});

// The components the pages of the cars and the drivers share (design.md of PCAR-154, Design System, app admin, the
// "mới" rows; PCAR-177).
describe('components.css (PCAR-154)', () => {
  const css = stripComments(componentsCss);

  it('draws a choice as a 44px box, two in a row from 761px in .choices--two and one below', () => {
    expect(blockOf(componentsCss, '.choice')).toMatch(/min-height:\s*44px/);
    expect(blockOf(componentsCss, '.choices')).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/);
    expect(css).toMatch(
      /@media \(min-width: 761px\)\s*\{\s*\.choices--two\s*\{\s*grid-template-columns:\s*repeat\(2,/,
    );
  });

  it.each(['.choice', '.consent'])('draws the focus of the checkbox around the whole %s', (box) => {
    expect(blockOf(componentsCss, `${box}:has(:focus-visible)`)).toMatch(
      /outline:\s*2px solid var\(--accent\)/,
    );
  });

  it('tells a read-only .input from one to fill in: card-3, and a focus ring that is not the accent', () => {
    expect(blockOf(componentsCss, '.input[readonly]')).toMatch(/background:\s*var\(--card-3\)/);
    const focus = blockOf(componentsCss, '.input[readonly]:focus');
    expect(focus).toMatch(/var\(--muted\)/);
    expect(focus).not.toMatch(/accent/);
  });

  it('frames the picture of a row in 64 × 44px, and in a 44px circle with --round', () => {
    expect(blockOf(componentsCss, '.thumb')).toMatch(/width:\s*64px;\s*height:\s*44px/);
    expect(blockOf(componentsCss, '.thumb--round')).toMatch(
      /width:\s*44px;\s*border-radius:\s*50%/,
    );
  });

  it('frames the preview of an image in a 140px circle and in 16:10 at 200px', () => {
    expect(blockOf(componentsCss, '.upload--round .upload__preview')).toMatch(
      /width:\s*140px;\s*height:\s*140px;\s*border-radius:\s*50%/,
    );
    expect(blockOf(componentsCss, '.upload--wide .upload__preview')).toMatch(
      /width:\s*200px;\s*height:\s*125px/,
    );
  });

  it('marks a language code that is there by its fill and one that is not by its ring, not by colour alone', () => {
    expect(blockOf(componentsCss, '.lang-code--done')).not.toMatch(/box-shadow/);
    expect(blockOf(componentsCss, '.lang-code--todo')).toMatch(/box-shadow:\s*inset 0 0 0 1px/);
  });

  // The dialog with a form and the filter chips of the FAQ page (ADM-INFO03 of PCAR-152; PCAR-162).
  it('scrolls a .dialog--form taller than the window inside itself', () => {
    const dialog = blockOf(componentsCss, '.dialog--form');
    expect(dialog).toMatch(/width:\s*min\(680px, calc\(100% - 28px\)\)/);
    expect(dialog).toMatch(/max-height:\s*calc\(100dvh - 28px\)/);
    expect(dialog).toMatch(/overflow-y:\s*auto/);
    // After .dialog, whose width it takes over.
    expect(css.indexOf('.dialog--form {')).toBeGreaterThan(css.indexOf('.dialog {'));
  });

  it('paints the chip in use like .btn--primary', () => {
    const chip = blockOf(componentsCss, ".chip[aria-pressed='true']");
    expect(chip).toMatch(/background:\s*var\(--accent-grad\)/);
    expect(chip).toMatch(/color:\s*var\(--accent-ink\)/);
  });

  /** The tokens in effect for a combination of data-mode and data-holiday, as the cascade applies them. */
  function tokensOf(...selectors: string[]): Map<string, string> {
    const declarations = [ROOT, ...selectors].flatMap((selector) =>
      [...blockOf(tokensCss, selector).matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map(
        (match) => [match[1] ?? '', match[2] ?? ''] as const,
      ),
    );
    return new Map(declarations);
  }

  function valueOf(tokens: Map<string, string>, name: string): string {
    const value = tokens.get(name);
    if (value === undefined) throw new Error(`${name} is not declared`);
    const reference = /^var\((--[a-z0-9-]+)\)$/.exec(value)?.[1];
    return reference ? valueOf(tokens, reference) : value;
  }

  /** What a card may lie on: each colour of the wall and of the five orbs, seen through its glass. */
  function cardsOf(tokens: Map<string, string>): Rgb[] {
    const behind = ['--wall', '--orb-1', '--orb-2', '--orb-3', '--orb-4', '--orb-5'].flatMap(
      (name) => valueOf(tokens, name).match(HEX_RE) ?? [],
    );
    return behind.map((hex) =>
      over(valueOf(tokens, '--glass'), throughBlur(valueOf(tokens, '--blur'), parseHex(hex).color)),
    );
  }

  /** The background of a rule over `card`: its layers from the last, --bg alone hiding the card. */
  function groundOf(tokens: Map<string, string>, selector: string, card: Rgb): Rgb {
    const rule = blockOf(componentsCss, selector);
    const background = /background:\s*([^;]+);/.exec(rule)?.[1] ?? '';
    const layers = [
      ...new Set([...background.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1] ?? '')),
    ];
    return layers.reduceRight((ground, name) => over(valueOf(tokens, name), ground), card);
  }

  function colorOf(tokens: Map<string, string>, selector: string): Rgb {
    const name = /(?:^|[\s;])color:\s*var\((--[a-z0-9-]+)\)/.exec(
      blockOf(componentsCss, selector),
    )?.[1];
    if (!name) throw new Error(`No colour in ${selector}`);
    return parseHex(valueOf(tokens, name)).color;
  }

  // Each text, or icon, then the rule that paints behind it, and the minimum of WCAG AA (1.4.3, 1.4.11).
  const PAIRS: [text: string, behind: string, minimum: number][] = [
    ['.choice', '.choice', 4.5],
    ['.consent', '.consent', 4.5],
    ['.input', '.input[readonly]', 4.5],
    ['.note', '.note', 4.5],
    ['.note__icon', '.note', 3],
    ['.lang-code', '.lang-code', 4.5],
    ['.lang-code--done', '.lang-code--done', 4.5],
    ['.lang-code--todo', '.lang-code--todo', 4.5],
    // PCAR-162: a chip of a filter lies on the backdrop itself.
    ['.chip', '.chip', 4.5],
  ];

  it.each([
    ['light, default', []],
    ['dark, default', [DARK]],
    ['light, christmas', [CHRISTMAS]],
    ['dark, christmas', [DARK, CHRISTMAS, CHRISTMAS_DARK]],
  ])('meets WCAG AA over the wall and every orb: %s', (_combination, selectors) => {
    const tokens = tokensOf(...selectors);
    const failing = PAIRS.flatMap(([text, behind, minimum]) => {
      const ratio = Math.min(
        ...cardsOf(tokens).map((card) =>
          contrast(colorOf(tokens, text), groundOf(tokens, behind, card)),
        ),
      );
      return ratio < minimum ? [`${text} on ${behind}: ${ratio.toFixed(2)}`] : [];
    });

    expect(failing).toEqual([]);
  });

  it('is in the catalogue docs/design-system/admin.md, class by class', () => {
    const classes = [
      '.choices',
      '.choices--two',
      '.choice',
      '.choice__input',
      '.consent',
      '.consent__input',
      '.note',
      '.note__icon',
      '.rows__media',
      '.rows__text',
      '.thumb',
      '.thumb--round',
      '.thumb__icon',
      '.lang-codes',
      '.lang-code',
      '.lang-code--done',
      '.lang-code--todo',
      '.upload--round',
      '.upload--wide',
      '.dialog--form',
      '.dialog__head',
      '.dialog__foot',
      '.dialog__danger',
      '.chips',
      '.chip',
      '.chip__count',
    ];
    const styled = new Set([...css.matchAll(/\.[a-z][\w-]*/g)].map(([name]) => name));
    expect(classes.filter((name) => !styled.has(name))).toEqual([]);
    expect(classes.filter((name) => !adminDoc.includes(name))).toEqual([]);
  });
});

// What the page of the contact channels adds (ADM-SET03 of PCAR-152, PCAR-174).
describe('components.css (ADM-SET03 of PCAR-152)', () => {
  const root = blockOf(tokensCss, ROOT);
  const colorOf = (name: string) =>
    parseHex(new RegExp(`${name}:\\s*(#[0-9a-f]+);`).exec(root)?.[1] ?? '').color;

  it('shows a whole image at 132px, as tall as it is, on the white a phone reads a QR code from', () => {
    expect(blockOf(componentsCss, '.upload--whole .upload__preview')).toMatch(
      /width:\s*132px;\s*height:\s*auto/,
    );
    expect(blockOf(componentsCss, '.upload--whole .upload__image')).toMatch(
      /height:\s*auto;\s*object-fit:\s*contain/,
    );
    expect(colorOf('--qr-ground')).toEqual([255, 255, 255]);
  });

  it('joins the box of a prefix to its input', () => {
    expect(blockOf(componentsCss, '.field__prefix')).toMatch(
      /border-radius:\s*var\(--r-field\) 0 0 var\(--r-field\)/,
    );
    expect(blockOf(componentsCss, '.field__prefix + .input')).toMatch(
      /border-radius:\s*0 var\(--r-field\) var\(--r-field\) 0/,
    );
  });

  it('meets WCAG AA in the dots of the channels and in the bubble of WhatsApp', () => {
    const dots = ['whatsapp', 'zalo', 'messenger', 'line', 'wechat', 'phone'].map((channel) =>
      contrast(colorOf(`--channel-${channel}`), colorOf('--channel-ink')),
    );
    dots.push(contrast(colorOf('--channel-kakaotalk'), colorOf('--channel-kakaotalk-ink')));
    expect(Math.min(...dots)).toBeGreaterThanOrEqual(3);
    expect(contrast(colorOf('--bubble'), colorOf('--bubble-ink'))).toBeGreaterThanOrEqual(4.5);
  });

  it('is in the catalogue docs/design-system/admin.md', () => {
    const names = ['.upload--whole', '.field__prefix', '--channel-ink', '--bubble', '--qr-ground'];
    expect(names.filter((name) => !adminDoc.includes(name))).toEqual([]);
  });
});
