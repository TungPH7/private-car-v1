import { expect, test } from 'vitest';

import { buildExperimental } from '~/config/next-experimental';

// The experimental flags of next.config.ts: the exceptions of the "no experimental" rule, section 0.5 of
// docs/coding-conventions/v1/00-tech-stack.md.

test('inlines the CSS of every page in a <style> tag of the <head> (ADR-0007, AC39 of PCAR-8)', () => {
  expect(buildExperimental({ lowMemBuild: false }).inlineCss).toBe(true);
});

test('keeps the build parallelism when NEXT_BUILD_LOW_MEM is not set', () => {
  expect(buildExperimental({ lowMemBuild: false })).toEqual({ inlineCss: true });
});

test('a low-memory build runs one worker and still inlines the CSS', () => {
  expect(buildExperimental({ lowMemBuild: true })).toEqual({ inlineCss: true, cpus: 1 });
});
