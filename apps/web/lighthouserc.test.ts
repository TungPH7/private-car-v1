// @vitest-environment node
import { describe, expect, test } from 'vitest';

import mobile from './lighthouserc.cjs';
import desktop from './lighthouserc.desktop.cjs';

// The two Lighthouse CI configs of `perf:lighthouse` hold the thresholds of AC39 of PCAR-8, measured as NFR1 says:
// Lighthouse with simulated throttling, as PageSpeed Insights runs it, 3 runs of each page for each preset; each score
// and metric compared on its own median over the 3 runs, and the audits that only pass or fail required in all 3 runs.
// The route page and the tour page assert every audit and score of AC39, their meta description among them. Their LCP
// has a threshold of its own, mobile 4 s and desktop 1 s, as Lighthouse counts the JS of Next and React before their
// cover image paints (decided by the human on 2026-12-17 for the route page, on 2026-12-19 for the tour page, AC10 of
// PCAR-104), and the page of the cars the same, whose LCP is the photo of the first car (NFR1, AC19 of PCAR-154); /en, /ja and the Contact page (NFR2 of PCAR-152), whose LCP is a text, keep those of AC39.
// The thresholds the human relaxed on 2026-12-23, as the speed of the CI machine varies (PCAR-136), are still compared
// at their old value, as a warning that fails nothing.

const MEDIAN = 'median';
const PESSIMISTIC = 'pessimistic';

/** The pages whose LCP element is a text. */
const TEXT_PATHS = ['/en', '/ja', '/en/contact'];
const ROUTE_PATH = '/en/routes/da-nang-airport-to-hoi-an';
const TOUR_PATH = '/en/day-trips/hue-city-tour-3-sites';
const CARS_PATH = '/en/cars';
/** The pages whose LCP element is a photo: the cover of the page, or the photo of the first car. */
const COVER_PATHS = [ROUTE_PATH, TOUR_PATH, CARS_PATH];
const MEASURED_PATHS = ['/en', '/ja', ROUTE_PATH, TOUR_PATH, '/en/contact', CARS_PATH];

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

const ACCESSIBILITY_AUDITS = [
  'color-contrast',
  'image-alt',
  'button-name',
  'link-name',
  'html-has-lang',
  'target-size',
];

type Config = typeof mobile;

/** The URL of a measured path on the measurement server, as Lighthouse CI reports it. */
function urlOf(config: Config, path: string): string {
  const url = config.ci.collect.url.find((measured) => new URL(measured).pathname === path);
  if (!url) throw new Error(`${path} is not a measured page`);
  return url;
}

/**
 * Every assertion that Lighthouse CI applies to the runs of `url`, with its name: Lighthouse CI applies every entry of
 * the assert matrix whose matchingUrlPattern matches the final URL of the run, and an entry with no pattern to every URL.
 */
function entriesAt(config: Config, url: string) {
  return config.ci.assert.assertMatrix
    .filter((entry) => !entry.matchingUrlPattern || new RegExp(entry.matchingUrlPattern).test(url))
    .flatMap((entry) => Object.entries(entry.assertions));
}

/** The assertions `name` that block a merge on the runs of `url`. */
function assertionsAt(config: Config, url: string, name: string): unknown[] {
  return entriesAt(config, url)
    .filter(([asserted, [level]]) => asserted === name && level === 'error')
    .map(([, assertion]) => assertion);
}

/** Every assertion that only warns on the runs of `url`, by name. */
function warningsAt(config: Config, url: string): unknown[] {
  return entriesAt(config, url).filter(([, [level]]) => level === 'warn');
}

/** The one assertion `name` that blocks a merge on the measured `path`, or undefined when no entry asserts it there. */
function assertionOf(config: Config, path: string, name: string): unknown {
  const assertions = assertionsAt(config, urlOf(config, path), name);
  if (assertions.length > 1)
    throw new Error(`${name} is asserted ${assertions.length} times on ${path}`);
  return assertions[0];
}

const onEveryPage = <T>(items: T[]): [string, T][] =>
  MEASURED_PATHS.flatMap((path) => items.map((item): [string, T] => [path, item]));

describe.each([
  { preset: 'mobile', config: mobile, reportDir: '.lighthouseci/mobile' },
  { preset: 'desktop', config: desktop, reportDir: '.lighthouseci/desktop' },
])('the $preset config', ({ config, reportDir }) => {
  test('AC10 measures /en, /ja, the route page, the tour page, the Contact page and the page of the cars of the measurement server on the loopback address, 3 runs each', () => {
    const urls = config.ci.collect.url.map((url) => new URL(url));

    expect(urls.map((url) => url.pathname)).toEqual(MEASURED_PATHS);
    expect(urls.every((url) => url.hostname === '127.0.0.1')).toBe(true);
    expect(config.ci.collect.numberOfRuns).toBe(3);
  });

  test('throttles by simulation, as PageSpeed Insights does', () => {
    expect(config.ci.collect.settings.throttlingMethod).toBe('simulate');
  });

  test('keeps the reports of the preset in a folder of .lighthouseci', () => {
    expect(config.ci.upload).toEqual({ target: 'filesystem', outputDir: reportDir });
  });

  test.each(onEveryPage(CRAWL_AND_CONTENT_AUDITS))(
    'requires on %s the SEO audit %s to pass in every run',
    (path, audit) => {
      expect(assertionOf(config, path, audit)).toEqual([
        'error',
        { minScore: 1, aggregationMethod: PESSIMISTIC },
      ]);
    },
  );

  test.each(onEveryPage(ACCESSIBILITY_AUDITS))(
    'requires on %s the accessibility audit %s to pass in every run',
    (path, audit) => {
      expect(assertionOf(config, path, audit)).toEqual([
        'error',
        { minScore: 1, aggregationMethod: PESSIMISTIC },
      ]);
    },
  );

  test.each(onEveryPage(['accessibility', 'best-practices']))(
    'requires on %s 100 in %s on its median over the 3 runs',
    (path, category) => {
      expect(assertionOf(config, path, `categories:${category}`)).toEqual([
        'error',
        { minScore: 1, aggregationMethod: MEDIAN },
      ]);
    },
  );

  test.each(MEASURED_PATHS)('requires on %s 100 in seo on its median over the 3 runs', (path) => {
    expect(assertionOf(config, path, 'categories:seo')).toEqual([
      'error',
      { minScore: 1, aggregationMethod: MEDIAN },
    ]);
  });
});

describe('the mobile config', () => {
  test('runs the default mobile settings of Lighthouse: Moto G Power on slow 4G', () => {
    expect(mobile.ci.collect.settings).toEqual({ throttlingMethod: 'simulate' });
  });

  test.each([
    ...onEveryPage<[string, Record<string, number>]>([
      ['categories:performance', { minScore: 0.85 }],
      ['first-contentful-paint', { maxNumericValue: 1100 }],
      ['total-blocking-time', { maxNumericValue: 300 }],
      ['cumulative-layout-shift', { maxNumericValue: 0 }],
      ['speed-index', { maxNumericValue: 1100 }],
    ]),
    ...TEXT_PATHS.map((path): [string, [string, Record<string, number>]] => [
      path,
      ['largest-contentful-paint', { maxNumericValue: 2000 }],
    ]),
  ])('AC39 asserts on %s %j on its median over the 3 runs', (path, [name, threshold]) => {
    expect(assertionOf(mobile, path, name)).toEqual([
      'error',
      { ...threshold, aggregationMethod: MEDIAN },
    ]);
  });

  test.each(COVER_PATHS)(
    'AC10 asserts an LCP of at most 4 s on %s, on its median over the 3 runs',
    (path) => {
      expect(assertionOf(mobile, path, 'largest-contentful-paint')).toEqual([
        'error',
        { maxNumericValue: 4000, aggregationMethod: MEDIAN },
      ]);
    },
  );

  test.each(COVER_PATHS)(
    'asserts the LCP of AC39 on any other URL, such as one %s would redirect to',
    (path) => {
      const redirected = `${urlOf(mobile, path)}/redirected`;

      expect(assertionsAt(mobile, redirected, 'largest-contentful-paint')).toEqual([
        ['error', { maxNumericValue: 2000, aggregationMethod: MEDIAN }],
      ]);
    },
  );
});

describe('the warnings of the mobile config', () => {
  const PERFORMANCE_AND_FCP = [
    ['categories:performance', ['warn', { minScore: 0.9, aggregationMethod: MEDIAN }]],
    ['first-contentful-paint', ['warn', { maxNumericValue: 900, aggregationMethod: MEDIAN }]],
  ];

  test.each(TEXT_PATHS)(
    'AC39 warns on %s below 90 in performance and above 0.9 s of FCP, and on nothing else',
    (path) => {
      expect(warningsAt(mobile, urlOf(mobile, path))).toEqual(PERFORMANCE_AND_FCP);
    },
  );

  test.each(COVER_PATHS)(
    'AC10 warns on %s above 3.5 s of LCP too, on its median over the 3 runs',
    (path) => {
      expect(warningsAt(mobile, urlOf(mobile, path))).toEqual([
        ...PERFORMANCE_AND_FCP,
        [
          'largest-contentful-paint',
          ['warn', { maxNumericValue: 3500, aggregationMethod: MEDIAN }],
        ],
      ]);
    },
  );
});

describe('the desktop config', () => {
  test('runs the desktop preset of Lighthouse', () => {
    expect(desktop.ci.collect.settings).toEqual({
      preset: 'desktop',
      throttlingMethod: 'simulate',
    });
  });

  test.each([
    ...onEveryPage<[string, Record<string, number>]>([
      ['categories:performance', { minScore: 1 }],
      ['first-contentful-paint', { maxNumericValue: 350 }],
      ['total-blocking-time', { maxNumericValue: 10 }],
      ['cumulative-layout-shift', { maxNumericValue: 0.001 }],
      ['speed-index', { maxNumericValue: 400 }],
    ]),
    ...TEXT_PATHS.map((path): [string, [string, Record<string, number>]] => [
      path,
      ['largest-contentful-paint', { maxNumericValue: 500 }],
    ]),
  ])('AC39 asserts on %s %j on its median over the 3 runs', (path, [name, threshold]) => {
    expect(assertionOf(desktop, path, name)).toEqual([
      'error',
      { ...threshold, aggregationMethod: MEDIAN },
    ]);
  });

  test.each(COVER_PATHS)(
    'AC10 asserts an LCP of at most 1 s on %s, on its median over the 3 runs',
    (path) => {
      expect(assertionOf(desktop, path, 'largest-contentful-paint')).toEqual([
        'error',
        { maxNumericValue: 1000, aggregationMethod: MEDIAN },
      ]);
    },
  );

  test.each(COVER_PATHS)(
    'asserts the LCP of AC39 on any other URL, such as one %s would redirect to',
    (path) => {
      const redirected = `${urlOf(desktop, path)}/redirected`;

      expect(assertionsAt(desktop, redirected, 'largest-contentful-paint')).toEqual([
        ['error', { maxNumericValue: 500, aggregationMethod: MEDIAN }],
      ]);
    },
  );
});

describe('the warnings of the desktop config', () => {
  test.each(MEASURED_PATHS)('AC39 warns on %s above 0.3 s of FCP, and on nothing else', (path) => {
    expect(warningsAt(desktop, urlOf(desktop, path))).toEqual([
      ['first-contentful-paint', ['warn', { maxNumericValue: 300, aggregationMethod: MEDIAN }]],
    ]);
  });
});
