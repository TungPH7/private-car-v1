// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { parseCssBlocks } from '~/testing/css-blocks';

// Epic PCAR-140, Story PCAR-145. The layout and the motion of the stops of a route page. jsdom computes no styles, so
// these tests read the CSS module as text; route-journey.spec.ts checks the same in a browser.

const css = parseCssBlocks(
  readFileSync(fileURLToPath(new URL('./route-journey.module.css', import.meta.url)), 'utf8'),
);
const declarationsOf = (...path: string[]) =>
  css.find((block) => block.path.join(' | ') === path.join(' | '))?.declarations;

const DESKTOP = '@media (min-width: 900px)';
const MOTION = [
  '@supports (animation-timeline: view())',
  '@media (prefers-reduced-motion: no-preference)',
];

describe('route-journey.module.css', () => {
  it('AC15 stacks a stop below 900px, its photo first, and gives it two even columns from 900px', () => {
    expect(declarationsOf('.stop')?.get('grid-template-columns')).toBe('minmax(0, 1fr)');
    expect(declarationsOf('.photo')?.get('order')).toBe('-1');
    expect(declarationsOf(DESKTOP, '.stop')?.get('grid-template-columns')).toBe(
      'repeat(2, minmax(0, 1fr))',
    );
    expect(declarationsOf(DESKTOP, '.photo')?.get('order')).toBe('0');
  });

  it('AC15 AC16 keeps the photo and its placeholder at 3:2', () => {
    expect(declarationsOf('.photo')?.get('aspect-ratio')).toBe('3 / 2');
  });

  it('AC17 drives the car by the scroll of the whole journey, from cover 25% to cover 75%', () => {
    expect(declarationsOf(...MOTION, '.journey')?.get('view-timeline')).toBe(
      '--route-journey block',
    );
    const car = declarationsOf(...MOTION, '.car');
    expect(car?.get('animation-timeline')).toBe('--route-journey');
    expect(car?.get('animation-range')).toBe('cover 25% cover 75%');
  });

  it('AC18 lets each photo rise on its own, from entry 0% to entry 70%', () => {
    const photo = declarationsOf(...MOTION, '.photo');
    expect(photo?.get('animation-timeline')).toBe('view()');
    expect(photo?.get('animation-range')).toBe('entry 0% entry 70%');
    const from = declarationsOf('@keyframes rise', 'from');
    expect(from?.get('opacity')).toBe('0.35');
    expect(from?.get('transform')).toBe('translateY(var(--space-6))');
  });

  // NFR5: the default style is the final state, so no browser is left with a pale photo.
  it('AC18 animates, fades and moves nothing outside @supports and no-preference', () => {
    const outside = css.filter(
      ({ path }) =>
        !path.join(' | ').startsWith(MOTION.join(' | ')) && !path[0]?.startsWith('@keyframes'),
    );
    const names = outside.flatMap(({ declarations }) => [...declarations.keys()]);

    expect(names.filter((name) => /^(animation|opacity|transform|transition)/.test(name))).toEqual(
      [],
    );
  });

  it('NFR5 animates transform and opacity only', () => {
    const keyframes = css.filter(({ path }) => path[0]?.startsWith('@keyframes'));
    const names = new Set(keyframes.flatMap(({ declarations }) => [...declarations.keys()]));

    expect([...names].sort()).toEqual(['opacity', 'transform']);
  });

  it('AC17 has no scroll box around the car, which would freeze it', () => {
    const names = css.flatMap(({ declarations }) => [...declarations.keys()]);

    expect(names.filter((name) => name.startsWith('overflow') && name !== 'overflow-wrap')).toEqual(
      [],
    );
  });
});
