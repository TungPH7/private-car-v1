import { describe, expect, it } from 'vitest';

import componentsCss from '@/styles/components.css?raw';
import globalCss from '@/styles/global.css?raw';
import tokensCss from '@/styles/tokens.css?raw';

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
