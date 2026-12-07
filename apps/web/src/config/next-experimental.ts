import type { NextConfig } from 'next';

// The `experimental` block of next.config.ts. Every flag here is an exception of the "no experimental" rule, section
// 0.5 [MUST] of docs/coding-conventions/v1/00-tech-stack.md, with its reason and its removal plan. No other experimental
// flag goes in. A plain file with no dependency and no `~` import, as the config compiler of Next does not apply the
// `paths` of tsconfig (see security-headers.ts).

type ExperimentalConfig = NonNullable<NextConfig['experimental']>;

export interface ExperimentalOptions {
  /** `NEXT_BUILD_LOW_MEM=1`: the opt-in escape hatch of machines with little RAM. */
  lowMemBuild: boolean;
}

export function buildExperimental({ lowMemBuild }: ExperimentalOptions): ExperimentalConfig {
  return {
    // ADR-0007: Next writes the CSS of a page in a `<style>` tag of the `<head>` instead of a
    // `<link rel="stylesheet">`, so the first frame does not wait for a render-blocking request (FCP of AC39 of
    // PCAR-8). It only works in production builds: `next dev`, where the E2E runs, keeps the `<link>` tags. Remove it
    // when Next ships the feature as stable (switch to the stable name), or write a new ADR when Next drops it.
    inlineCss: true,

    // Static generation runs about (cores − 1) workers in parallel by default, and a machine or CI runner with little
    // RAM can run out of memory when a page has many client islands. A low-memory build runs one worker: slower, but
    // with less RAM. A real build keeps the default parallelism. A bigger heap alone does not help: the memory goes to
    // the sum of the workers, not to the heap of one process.
    ...(lowMemBuild ? { cpus: 1 } : {}),
  };
}
