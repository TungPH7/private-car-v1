// The Lighthouse CI config of one preset of `perf:lighthouse` (PCAR-32), built from the thresholds of AC39 of PCAR-8 that
// lighthouserc.cjs and lighthouserc.desktop.cjs give it, measured as NFR1 says:
// - the pages of measured-pages.cjs on the perf server (serve.mjs): /en, /ja, and the route page (AC32 of
//   PCAR-52) and the tour page (AC10 of PCAR-104) of the stub api, /en/contact (NFR2 of PCAR-152) and /en/cars (NFR1 of
//   PCAR-154), 3 runs of each, none of them warmed up first;
// - simulated throttling, as PageSpeed Insights runs Lighthouse;
// - each score and metric compared on its own median over the 3 runs, not on one median run: Lighthouse CI picks that
//   run by FCP and TTI, not by score, so it may pick the worst of the 3 (decided on 2026-12-07);
// - the audits that only pass or fail (Crawling & Indexing, Content best practices, Accessibility) required in all 3 runs,
//   each asserted by name, so a failing run names the audit that fell;
// - every assertion on every measured page, but for the waivers of WAIVERS and the thresholds of PAGE_THRESHOLDS below;
// - a threshold that blocks a merge fails the check ('error'); the stricter one it had before the human relaxed it on
//   2026-12-23 (PCAR-136) is still compared, on the same median, and only warns ('warn'), so a page that slows down
//   still shows.
const { MEASURED_PATHS, MEASURED_ROUTE_SLUG, MEASURED_TOUR_SLUG } = require('./measured-pages.cjs');
const { PERF_WEB_URL } = require('./perf-ports.cjs');

/** @typedef {'mobile' | 'desktop'} Preset */

const NUMBER_OF_RUNS = 3;
/** The folder `lhci collect` writes to; each preset keeps its reports in a folder of its own inside it. */
const REPORT_DIR = '.lighthouseci';

/**
 * The SEO audits of Lighthouse 13.6.0 besides structured data, which is manual: Crawling & Indexing and Content best
 * practices. Lighthouse 13 groups them 4 and 6 where AC39 counts 6 and 4; all 10 must pass either way.
 */
const SEO_AUDITS = [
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

/**
 * The accessibility audits of Lighthouse 13.6.0 that make up its score. The weight-0 and manual audits are left out,
 * as they never count towards the 100 of AC39. Lighthouse counts a not-applicable audit as passed.
 */
const ACCESSIBILITY_AUDITS = [
  'accesskeys',
  'bypass',
  'heading-order',
  'tabindex',
  'aria-allowed-attr',
  'aria-command-name',
  'aria-conditional-attr',
  'aria-deprecated-role',
  'aria-dialog-name',
  'aria-hidden-body',
  'aria-hidden-focus',
  'aria-input-field-name',
  'aria-meter-name',
  'aria-progressbar-name',
  'aria-prohibited-attr',
  'aria-required-attr',
  'aria-required-children',
  'aria-required-parent',
  'aria-roles',
  'aria-text',
  'aria-toggle-field-name',
  'aria-tooltip-name',
  'aria-treeitem-name',
  'aria-valid-attr-value',
  'aria-valid-attr',
  'duplicate-id-aria',
  'button-name',
  'document-title',
  'form-field-multiple-labels',
  'frame-title',
  'image-alt',
  'input-button-name',
  'input-image-alt',
  'label',
  'link-name',
  'object-alt',
  'select-name',
  'skip-link',
  'color-contrast',
  'link-in-text-block',
  'definition-list',
  'dlitem',
  'list',
  'listitem',
  'td-headers-attr',
  'th-has-data-cells',
  'html-has-lang',
  'html-lang-valid',
  'html-xml-lang-mismatch',
  'valid-lang',
  'meta-refresh',
  'meta-viewport',
  'target-size',
  'landmark-one-main',
  'autocomplete-valid',
  'presentation-role-conflict',
  'svg-img-alt',
  'video-caption',
];

/**
 * The assertions left out on one measured page, each until the item named builds what they check. The page is still
 * measured, and its reports still show the audit; only its assertion is left out, on that page alone.
 */
/** @type {{ path: string, assertions: string[], until: string }[]} */
const WAIVERS = [];

/**
 * The metrics that one measured page asserts against a threshold of its own instead of that of AC39, by preset. The
 * page is still measured on every other assertion, and any other URL keeps the threshold of AC39. A preset of
 * `warnAbove` also warns above that stricter value.
 */
/** @type {{ path: string, audit: string, maxNumericValue: Record<Preset, number>, warnAbove: Partial<Record<Preset, number>> }[]} */
const PAGE_THRESHOLDS = [
  {
    // The cover image of the route page of PCAR-66 is its LCP element. In the observed trace it paints at about 125 ms,
    // but the simulated throttling of Lighthouse (Lantern) counts every script loaded and run before an image LCP, about
    // 240 KB of Next and React, where /en and /ja paint text with their FCP. On CI, 3 runs of each gave 2.71 to 3.22 s on
    // mobile and 0.77 to 0.90 s on desktop. Decided by the human on 2026-12-17 (comment on PCAR-69): mobile 3.5 s and
    // desktop 1 s on the pages of a cover alone, to look at again with the CrUX numbers of Production. Decided by the
    // human on 2026-12-23 (PCAR-136): mobile 4 s, and a warning above 3.5 s, as the simulated throttling multiplies the
    // CPU time of the CI machine, whose speed varies (benchmarkIndex 4200, then 2650 to 2950), so the check fell on
    // pages no PR had changed.
    path: `/en/routes/${MEASURED_ROUTE_SLUG}`,
    audit: 'largest-contentful-paint',
    maxNumericValue: { mobile: 4000, desktop: 1000 },
    warnAbove: { mobile: 3500 },
  },
  {
    // The cover image of a tour page is its LCP element, as on the route page above, so it has the threshold of that page
    // (AC10 and NFR7 of PCAR-104, decided by the human on 2026-12-19). Decided by the human on 2026-12-23 (PCAR-136),
    // for the speed of the CI machine too: mobile 4 s, and a warning above 3.5 s; a slow one gave a median of 3596 ms.
    path: `/en/day-trips/${MEASURED_TOUR_SLUG}`,
    audit: 'largest-contentful-paint',
    maxNumericValue: { mobile: 4000, desktop: 1000 },
    warnAbove: { mobile: 3500 },
  },
  {
    // The photo of the first car is the LCP element of the page of the cars, so it has the threshold of the route page
    // (NFR1 of PCAR-154).
    path: '/en/cars',
    audit: 'largest-contentful-paint',
    maxNumericValue: { mobile: 4000, desktop: 1000 },
    warnAbove: { mobile: 3500 },
  },
];

/** @param {string} text @returns {string} The text, matched as it is inside a regular expression. */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** @param {string} path @returns {string} The URL of a measured path on the perf server, matched as it is. */
const urlPatternOf = (path) => escapeRegExp(`${PERF_WEB_URL}${path}`);

/** @param {string} path @returns {string} The matchingUrlPattern of a measured path alone. */
const onlyOn = (path) => `^${urlPatternOf(path)}/?$`;

/**
 * @param {Record<string, number>} threshold
 * @param {'error' | 'warn'} [level] 'error' blocks a merge; 'warn' is only reported.
 * @returns {[string, Record<string, unknown>]}
 */
const onMedian = (threshold, level = 'error') => [
  level,
  { ...threshold, aggregationMethod: 'median' },
];

/**
 * The assert matrix of Lighthouse CI: one entry, with no URL pattern, of every assertion no waiver or page threshold
 * names; then, for each assertion one of them names, one entry on every URL but those of its pages, and one entry on
 * each page that asserts it against a threshold of its own. An URL none of them names, such as one a measured page
 * redirected to, gets every assertion of AC39. Last come the warnings, in entries of their own, as one entry holds one
 * assertion of a name: one entry on every URL, and one on each page of PAGE_THRESHOLDS that warns.
 * @param {Record<string, [string, Record<string, unknown>]>} assertions
 * @param {Record<string, [string, Record<string, unknown>]>} warnings
 * @param {Preset} preset
 */
function assertMatrix(assertions, warnings, preset) {
  /** @type {Map<string, { path: string, assertion?: [string, Record<string, unknown>] }[]>} */
  const exceptions = new Map();
  /** @param {string} name @param {{ path: string, assertion?: [string, Record<string, unknown>] }} exception */
  const except = (name, exception) =>
    exceptions.set(name, [...(exceptions.get(name) ?? []), exception]);
  for (const waiver of WAIVERS) {
    for (const name of waiver.assertions) except(name, { path: waiver.path });
  }
  for (const { path, audit, maxNumericValue } of PAGE_THRESHOLDS) {
    except(audit, { path, assertion: onMedian({ maxNumericValue: maxNumericValue[preset] }) });
  }

  const kept = Object.fromEntries(
    Object.entries(assertions).filter(([name]) => !exceptions.has(name)),
  );
  /** @type {{ matchingUrlPattern?: string, assertions: Record<string, [string, Record<string, unknown>]> }[]} */
  const matrix = [{ assertions: kept }];
  for (const [name, pages] of exceptions) {
    const urls = pages.map((page) => urlPatternOf(page.path));
    matrix.push({
      matchingUrlPattern: `^(?!(?:${urls.join('|')})/?$)`,
      assertions: { [name]: assertions[name] },
    });
    for (const { path, assertion } of pages) {
      if (assertion) {
        matrix.push({ matchingUrlPattern: onlyOn(path), assertions: { [name]: assertion } });
      }
    }
  }

  matrix.push({ assertions: warnings });
  for (const { path, audit, warnAbove } of PAGE_THRESHOLDS) {
    const maxNumericValue = warnAbove[preset];
    if (maxNumericValue !== undefined) {
      matrix.push({
        matchingUrlPattern: onlyOn(path),
        assertions: { [audit]: onMedian({ maxNumericValue }, 'warn') },
      });
    }
  }
  return matrix;
}

/** @type {[string, Record<string, unknown>]} */
const inEveryRun = ['error', { minScore: 1, aggregationMethod: 'pessimistic' }];

/**
 * @param {object} options
 * @param {Preset} options.name The folder of the reports in .lighthouseci.
 * @param {Record<string, unknown>} options.settings The settings of Lighthouse beyond simulated throttling.
 * @param {number} options.performance The lowest performance score, 0 to 1.
 * @param {Record<string, number>} options.metrics The highest value of each metric, by audit id, in ms but for CLS.
 * @param {{ performance?: number, metrics: Record<string, number> }} options.warnings The stricter performance score and
 *   values of metrics that only warn.
 */
function lighthouseConfig({ name, settings, performance, metrics, warnings }) {
  /** @type {Record<string, [string, Record<string, unknown>]>} */
  const assertions = {};
  for (const audit of [...SEO_AUDITS, ...ACCESSIBILITY_AUDITS]) assertions[audit] = inEveryRun;
  assertions['categories:performance'] = onMedian({ minScore: performance });
  for (const category of ['accessibility', 'best-practices', 'seo']) {
    assertions[`categories:${category}`] = onMedian({ minScore: 1 });
  }
  for (const [audit, maxNumericValue] of Object.entries(metrics)) {
    assertions[audit] = onMedian({ maxNumericValue });
  }
  /** @type {Record<string, [string, Record<string, unknown>]>} */
  const warned = {};
  if (warnings.performance !== undefined) {
    warned['categories:performance'] = onMedian({ minScore: warnings.performance }, 'warn');
  }
  for (const [audit, maxNumericValue] of Object.entries(warnings.metrics)) {
    warned[audit] = onMedian({ maxNumericValue }, 'warn');
  }

  return {
    ci: {
      collect: {
        url: MEASURED_PATHS.map((path) => `${PERF_WEB_URL}${path}`),
        numberOfRuns: NUMBER_OF_RUNS,
        settings: { ...settings, throttlingMethod: 'simulate' },
      },
      assert: { assertMatrix: assertMatrix(assertions, warned, name) },
      upload: { target: 'filesystem', outputDir: `${REPORT_DIR}/${name}` },
    },
  };
}

module.exports = { lighthouseConfig, REPORT_DIR };
