// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { type CssBlock, parseCssBlocks } from '~/testing/css-blocks';

/**
 * Guards of the snow of the Christmas hero (USR-HOME01.12, AC24, NFR7 of PCAR-8) in `home-hero.module.css`. jsdom
 * computes no styles, so this test reads the module as text; the E2E of AC24 watches the snow in a real browser.
 */

const readText = (relativePath: string) =>
  readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

const heroCss = readText('./home-hero.module.css');
const blocks = parseCssBlocks(heroCss);
const declaredTokens = new Set(
  parseCssBlocks(readText('../../../styles/tokens.css'))
    .flatMap((block) => [...block.declarations.keys()])
    .filter((name) => name.startsWith('--')),
);

const CHRISTMAS = ":global(:root[data-holiday='christmas'])";
const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)';

/** The selector of a block: the last prelude that is not an at-rule. */
const selectorOf = (block: CssBlock) =>
  block.path.findLast((prelude) => !prelude.startsWith('@')) ?? '';
const atRulesOf = (block: CssBlock) => block.path.filter((prelude) => prelude.startsWith('@'));

/** The blocks that style one pseudo-element of the photo, outside any media query. */
function layerBlocks(pseudo: '::before' | '::after'): CssBlock[] {
  return blocks.filter(
    (block) =>
      atRulesOf(block).length === 0 &&
      selectorOf(block)
        .split(',')
        .some((selector) => selector.trim().endsWith(`.photo${pseudo}`)),
  );
}

/** The declarations of one pseudo-element of the photo, merged in the order of the module. */
function layer(pseudo: '::before' | '::after'): Map<string, string> {
  const merged = new Map<string, string>();
  for (const block of layerBlocks(pseudo)) {
    for (const [name, value] of block.declarations) merged.set(name, value.replace(/\s+/g, ' '));
  }
  return merged;
}

/** The value of `transform` at the end of a keyframes rule of the module. */
function fallDistance(animationName: string): string | undefined {
  const end = blocks.find(
    (block) =>
      block.path[0] === `@keyframes ${animationName}` &&
      ['to', '100%'].includes(block.path[1] ?? ''),
  );
  return /^translateY\((.+)\)$/.exec(end?.declarations.get('transform') ?? '')?.[1];
}

/** The height of each tile of a `background-size` such as `6.0625rem 7.0625rem, 8rem 9rem`. */
const tileHeights = (backgroundSize: string) =>
  backgroundSize.split(',').map((size) => size.trim().split(' ')[1]);

describe('home-hero.module.css: the snow of the Christmas hero', () => {
  it.each(['::before', '::after'] as const)(
    'draws the layer %s of the photo only in the Christmas theme',
    (pseudo) => {
      const selectors = layerBlocks(pseudo).flatMap((block) =>
        selectorOf(block)
          .split(',')
          .map((selector) => selector.trim())
          .filter((selector) => selector.endsWith(`.photo${pseudo}`)),
      );

      expect(selectors.length).toBeGreaterThan(0);
      for (const selector of selectors) expect(selector.startsWith(`${CHRISTMAS} `)).toBe(true);
    },
  );

  it.each(['::before', '::after'] as const)(
    'gives the layer %s white dots of the snow tokens, as decoration that takes no click',
    (pseudo) => {
      const declarations = layer(pseudo);

      expect(declarations.get('content')).toBe("''");
      expect(declarations.get('pointer-events')).toBe('none');
      expect(declarations.get('background-image')).toMatch(/var\(--snow-(near|mid|far)\)/);
    },
  );

  // NFR7: only transform and opacity move, so the snow runs on the compositor and lays out nothing.
  it('animates the snow with transform only', () => {
    const keyframes = blocks.filter((block) => block.path[0]?.startsWith('@keyframes '));

    expect(keyframes.length).toBeGreaterThan(0);
    for (const block of keyframes) {
      expect(
        [...block.declarations.keys()].filter((name) => name !== 'transform' && name !== 'opacity'),
      ).toEqual([]);
    }
  });

  // A layer that falls by one tile of its pattern in one loop starts the next loop where it was: no jump.
  it.each(['::before', '::after'] as const)(
    'makes the layer %s fall by exactly one tile of its dots in each loop of --dur-snow, starting one tile above the photo',
    (pseudo) => {
      const declarations = layer(pseudo);
      const [name, duration, timing, iterations] = (declarations.get('animation') ?? '').split(' ');
      const heights = tileHeights(declarations.get('background-size') ?? '');
      const distance = fallDistance(name ?? '');

      expect([duration, timing, iterations]).toEqual(['var(--dur-snow)', 'linear', 'infinite']);
      expect(new Set(heights)).toEqual(new Set([distance]));
      expect(declarations.get('top')).toBe(`calc(-1 * ${distance})`);
    },
  );

  it('moves the two layers at different speeds, as the layers of the design', () => {
    const near = fallDistance((layer('::before').get('animation') ?? '').split(' ')[0] ?? '');
    const far = fallDistance((layer('::after').get('animation') ?? '').split(' ')[0] ?? '');

    expect(near).toBeDefined();
    expect(far).toBeDefined();
    expect(near).not.toBe(far);
  });

  // AC24: with reduced motion the snow stays where it is.
  it('stops the snow when the device asks for reduced motion', () => {
    const stopped = blocks
      .filter((block) => atRulesOf(block).includes(REDUCED_MOTION))
      .filter((block) => block.declarations.get('animation') === 'none')
      .flatMap((block) =>
        selectorOf(block)
          .split(',')
          .map((selector) => selector.trim()),
      );

    expect(stopped).toEqual(
      expect.arrayContaining([`${CHRISTMAS} .photo::before`, `${CHRISTMAS} .photo::after`]),
    );
  });

  it('takes every colour from a token of tokens.css', () => {
    const withoutComments = heroCss.replace(/\/\*[\s\S]*?\*\//g, '');
    const used = [...withoutComments.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name ?? '');
    const local = new Set(
      blocks
        .flatMap((block) => [...block.declarations.keys()])
        .filter((name) => name.startsWith('--')),
    );

    expect(withoutComments.match(/#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch)\(/g)).toBeNull();
    expect(used.filter((name) => !declaredTokens.has(name) && !local.has(name))).toEqual([]);
  });
});
