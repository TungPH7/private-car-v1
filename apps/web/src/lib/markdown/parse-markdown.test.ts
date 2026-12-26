// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { markdownExamples } from '~/testing/markdown-examples';

import { isLinkTarget, type MarkdownBlock, parseMarkdown } from './parse-markdown';

/** Every link of a tree, in the order of the text. */
function linksOf(blocks: MarkdownBlock[]): string[] {
  const spans = blocks.flatMap((block) =>
    block.type === 'list' ? block.items.flat() : block.children,
  );
  return spans
    .flatMap((span) => (span.type === 'strong' ? span.children : [span]))
    .flatMap((span) => (span.type === 'link' ? [span.href] : []));
}

describe('parseMarkdown (AC2 of PCAR-152)', () => {
  it.each(markdownExamples.examples)('reads $name', ({ markdown, blocks }) => {
    expect(parseMarkdown(markdown)).toEqual(blocks);
  });

  it.each(markdownExamples.examples)(
    'makes a link only of an accepted target: $name',
    ({ markdown, links }) => {
      const accepted = links.filter((link) => link.accepted).map((link) => link.target);

      expect(linksOf(parseMarkdown(markdown))).toEqual(accepted);
    },
  );

  // NFR8: the time grows with the length of the text, whatever its signs. Each text is of the longest body the api
  // takes, 20,000 characters, and the shortest of three runs counts, so another process of the machine does not.
  it.each([
    ['['],
    ['*'],
    ['**a'],
    ['[a]('],
    ['[a](https://a.test/'],
    ['**[a]('],
    ['![a]('],
    ['- [a\n'],
    ['1. **\n\n'],
    [' '],
    ['\n'],
  ])('reads 20,000 characters of %j in 50 ms or less', (unit) => {
    const text = unit.repeat(Math.ceil(20_000 / unit.length)).slice(0, 20_000);
    // With and without an end for the last link, which is what a reader that starts over would look for each time.
    for (const markdown of [text, `${text.slice(0, -1)})`]) {
      const times = [1, 2, 3].map(() => {
        const start = performance.now();
        parseMarkdown(markdown);
        return performance.now() - start;
      });

      expect(Math.min(...times)).toBeLessThanOrEqual(50);
    }
  });
});

describe('isLinkTarget (AC2 of PCAR-152)', () => {
  it.each([
    ...markdownExamples.targets,
    ...markdownExamples.examples.flatMap(({ links }) => links),
  ])('answers $accepted for "$target"', ({ target, accepted }) => {
    expect(isLinkTarget(target)).toBe(accepted);
  });
});
