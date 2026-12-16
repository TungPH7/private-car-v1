// @vitest-environment node
import { describe, expect, test } from 'vitest';

import mobile from './lighthouserc.cjs';
import desktop from './lighthouserc.desktop.cjs';

// The two Lighthouse CI configs of `perf:lighthouse` hold the thresholds of AC39 of PCAR-8, measured as NFR1 says:
// Lighthouse with simulated throttling, as PageSpeed Insights runs it, 3 runs of each page for each preset; each score
// and metric compared on its own median over the 3 runs, and the audits that only pass or fail required in all 3 runs.

const MEDIAN = 'median';
const PESSIMISTIC = 'pessimistic';

/** The 10 audits of the SEO category besides structured data: Crawling & Indexing and Content best practices. */
const CRAWL_AND_CONTENT_AUDITS = [
  'is-crawlable',
  'http-status-code',
  'crawlable-anchors',
  'robots-txt',
  'hreflang',
  'canonical',
  'document-title',
  'meta-description',
  'link-text',
  'image-alt',
];

type Config = typeof mobile;

function assertionOf(config: Config, name: string): unknown {
  return config.ci.assert.assertions[name];
}

describe.each([
  { preset: 'mobile', config: mobile, reportDir: '.lighthouseci/mobile' },
  { preset: 'desktop', config: desktop, reportDir: '.lighthouseci/desktop' },
])('the $preset config', ({ config, reportDir }) => {
  test('AC32 measures /en, /ja and the route page of the measurement server on the loopback address, 3 runs each', () => {
    const urls = config.ci.collect.url.map((url) => new URL(url));

    expect(urls.map((url) => url.pathname)).toEqual([
      '/en',
      '/ja',
      '/en/routes/da-nang-airport-to-hoi-an',
    ]);
    expect(urls.every((url) => url.hostname === '127.0.0.1')).toBe(true);
    expect(config.ci.collect.numberOfRuns).toBe(3);
  });

  test('throttles by simulation, as PageSpeed Insights does', () => {
    expect(config.ci.collect.settings.throttlingMethod).toBe('simulate');
  });

  test('keeps the reports of the preset in a folder of .lighthouseci', () => {
    expect(config.ci.upload).toEqual({ target: 'filesystem', outputDir: reportDir });
  });

  test.each(CRAWL_AND_CONTENT_AUDITS)('requires the SEO audit %s to pass in every run', (audit) => {
    expect(assertionOf(config, audit)).toEqual([
      'error',
      { minScore: 1, aggregationMethod: PESSIMISTIC },
    ]);
  });

  test.each([
    'color-contrast',
    'image-alt',
    'button-name',
    'link-name',
    'html-has-lang',
    'target-size',
  ])('requires the accessibility audit %s to pass in every run', (audit) => {
    expect(assertionOf(config, audit)).toEqual([
      'error',
      { minScore: 1, aggregationMethod: PESSIMISTIC },
    ]);
  });

  test.each(['accessibility', 'best-practices', 'seo'])(
    'requires 100 in %s on its median over the 3 runs',
    (category) => {
      expect(assertionOf(config, `categories:${category}`)).toEqual([
        'error',
        { minScore: 1, aggregationMethod: MEDIAN },
      ]);
    },
  );
});

describe('the mobile config', () => {
  test('runs the default mobile settings of Lighthouse: Moto G Power on slow 4G', () => {
    expect(mobile.ci.collect.settings).toEqual({ throttlingMethod: 'simulate' });
  });

  test.each([
    ['categories:performance', { minScore: 0.9 }],
    ['first-contentful-paint', { maxNumericValue: 900 }],
    ['largest-contentful-paint', { maxNumericValue: 2000 }],
    ['total-blocking-time', { maxNumericValue: 300 }],
    ['cumulative-layout-shift', { maxNumericValue: 0 }],
    ['speed-index', { maxNumericValue: 1100 }],
  ])('AC39 asserts %s on its median over the 3 runs', (name, threshold) => {
    expect(assertionOf(mobile, name)).toEqual([
      'error',
      { ...threshold, aggregationMethod: MEDIAN },
    ]);
  });
});

describe('the desktop config', () => {
  test('runs the desktop preset of Lighthouse', () => {
    expect(desktop.ci.collect.settings).toEqual({
      preset: 'desktop',
      throttlingMethod: 'simulate',
    });
  });

  test.each([
    ['categories:performance', { minScore: 1 }],
    ['first-contentful-paint', { maxNumericValue: 300 }],
    ['largest-contentful-paint', { maxNumericValue: 500 }],
    ['total-blocking-time', { maxNumericValue: 10 }],
    ['cumulative-layout-shift', { maxNumericValue: 0.001 }],
    ['speed-index', { maxNumericValue: 400 }],
  ])('AC39 asserts %s on its median over the 3 runs', (name, threshold) => {
    expect(assertionOf(desktop, name)).toEqual([
      'error',
      { ...threshold, aggregationMethod: MEDIAN },
    ]);
  });
});
