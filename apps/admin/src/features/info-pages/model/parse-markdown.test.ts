import { describe, expect, it } from 'vitest';

import { markdownExamples } from '@/testing/markdown-examples';

import { isLinkTarget, readMarkdown } from './parse-markdown';

// The reader of the short Markdown (AC19 of PCAR-152), held to the examples that the web and the api read too.
describe('readMarkdown', () => {
  it.each(markdownExamples.examples)('reads $name', ({ markdown, blocks }) => {
    expect(readMarkdown(markdown).blocks).toEqual(blocks);
  });

  it.each(markdownExamples.examples)('finds every link of $name', ({ markdown, links }) => {
    expect(readMarkdown(markdown).links).toEqual(links);
  });

  // NFR8: the form reads the text at every key, so the time must grow with its length and not faster. Each text is of the
  // longest body the api takes; the shortest of three runs counts, so another process of the machine does not.
  it.each(['[', '*', '**a', '[a](', '[a](https://a.test/', '**[a](', '![a](', '- [a\n'])(
    'reads 20,000 characters of %j in 50 ms or less',
    (unit) => {
      const text = unit.repeat(Math.ceil(20_000 / unit.length)).slice(0, 20_000);
      for (const markdown of [text, `${text.slice(0, -1)})`]) {
        const times = [1, 2, 3].map(() => {
          const start = performance.now();
          readMarkdown(markdown);
          return performance.now() - start;
        });

        expect(Math.min(...times)).toBeLessThanOrEqual(50);
      }
    },
  );
});

describe('isLinkTarget', () => {
  it.each([
    ...markdownExamples.targets,
    ...markdownExamples.examples.flatMap(({ links }) => links),
  ])('answers $accepted for "$target"', ({ target, accepted }) => {
    expect(isLinkTarget(target)).toBe(accepted);
  });
});
