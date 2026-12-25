// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { parseCssBlocks } from '~/testing/css-blocks';

// Epic PCAR-140 (PCAR-151): the summary and the intro of a route page. jsdom computes no styles, so this test reads the
// CSS module as text; route-languages.spec.ts reads the page with an email address in the intro and text at 200%.

const css = parseCssBlocks(
  readFileSync(fileURLToPath(new URL('./route-summary.module.css', import.meta.url)), 'utf8'),
);

describe('route-summary.module.css', () => {
  // NFR11: the block sets it once, and the sentence and every paragraph inherit it.
  it('breaks a word wider than the column, in the sentence and in the intro of the admin alike', () => {
    const wraps = css
      .filter((block) => block.declarations.has('overflow-wrap'))
      .map((block) => [block.path.join(' | '), block.declarations.get('overflow-wrap')]);

    expect(wraps).toEqual([['.summary', 'break-word']]);
  });
});
