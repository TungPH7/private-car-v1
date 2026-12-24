// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { parseCssBlocks } from '~/testing/css-blocks';

// Epic PCAR-140 (PCAR-141): the column and the spaces of a section of a route page. jsdom computes no styles, so these
// tests read the CSS module as text.

const css = parseCssBlocks(
  readFileSync(fileURLToPath(new URL('./route-section.module.css', import.meta.url)), 'utf8'),
);
const declarationsOf = (...path: string[]) =>
  css.find((block) => block.path.join(' | ') === path.join(' | '))?.declarations;

const DESKTOP = '@media (min-width: 900px)';

describe('route-section.module.css', () => {
  it('has a column of --content-max with the margin of the page inside it', () => {
    const column = declarationsOf('.column');

    expect(column?.get('max-width')).toBe('var(--content-max)');
    expect(column?.get('margin')).toBe('0 auto');
    expect(column?.get('padding')).toBe('0 var(--gutter)');
  });

  // The space above a section is its padding, so a link to its id leaves room above the H2 (USR-ROUT02.22).
  it('stands 48px under the block above it, and 80px from 900px', () => {
    expect(declarationsOf('.section')?.get('padding-top')).toBe('var(--space-12)');
    expect(declarationsOf(DESKTOP, '.section')?.get('padding-top')).toBe('var(--space-20)');
  });

  it('gives a band the same space above it, and inside it above and under its content', () => {
    const band = declarationsOf('.band');
    const desktop = declarationsOf(DESKTOP, '.band');

    expect(band?.get('background')).toBe('var(--bg-alt)');
    expect(band?.get('margin-top')).toBe('var(--space-12)');
    expect(band?.get('padding-bottom')).toBe('var(--space-12)');
    expect(desktop?.get('margin-top')).toBe('var(--space-20)');
    expect(desktop?.get('padding-bottom')).toBe('var(--space-20)');
  });

  // 100vw counts the scrollbar, so the page would scroll sideways on a desktop; a scroll box around the stops would
  // freeze their car, which follows the scroll of the page (view()).
  it('has no 100vw and no scroll box', () => {
    const declarations = css.flatMap((block) => [...block.declarations]);

    expect(declarations.filter(([, value]) => value.includes('vw'))).toEqual([]);
    expect(
      declarations.filter(([name]) => name.startsWith('overflow') && name !== 'overflow-wrap'),
    ).toEqual([]);
  });
});
