// The Lighthouse CI config of one preset of `perf:lighthouse` (PCAR-32), built from the thresholds of AC39 of PCAR-8 that
// lighthouserc.cjs and lighthouserc.desktop.cjs give it, measured as NFR1 says:
// - the pages of measured-pages.cjs on the perf server (serve.mjs): /en, /ja and the route page of the stub api
//   (AC32 of PCAR-52), 3 runs of each, none of them warmed up first;
// - simulated throttling, as PageSpeed Insights runs Lighthouse;
// - each score and metric compared on its own median over the 3 runs, not on one median run: Lighthouse CI picks that
//   run by FCP and TTI, not by score, so it may pick the worst of the 3 (decided on 2026-12-07);
// - the audits that only pass or fail (Crawling & Indexing, Content best practices, Accessibility) required in all 3 runs,
//   each asserted by name, so a failing run names the audit that fell;
// - every assertion on every measured page, but for the waivers of WAIVERS below.
const { MEASURED_PATHS, MEASURED_ROUTE_SLUG } = require('./measured-pages.cjs');
const { PERF_WEB_URL } = require('./perf-ports.cjs');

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
const WAIVERS = [
  {
    // The route page of PCAR-66 has no meta description yet: PCAR-73 adds it, and removes this waiver in the same PR.
    // Without one the meta-description audit fails, and the SEO score falls to 0.92. Decided by the human on 2026-12-17
    // (comment on PCAR-69), so the page is measured from now on instead of after PCAR-73.
    path: `/en/routes/${MEASURED_ROUTE_SLUG}`,
    assertions: ['meta-description', 'categories:seo'],
    until: 'PCAR-73',
  },
];

/** @param {string} text @returns {string} The text, matched as it is inside a regular expression. */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The assert matrix of Lighthouse CI: one entry, with no URL pattern, of every assertion no waiver names, then one entry
 * for each waived assertion, on every URL but those of the pages that waive it. An URL no waiver names, such as one a
 * measured page redirected to, gets every assertion.
 * @param {Record<string, [string, Record<string, unknown>]>} assertions
 */
function assertMatrix(assertions) {
  const waived = new Set(WAIVERS.flatMap((waiver) => waiver.assertions));
  const kept = Object.fromEntries(Object.entries(assertions).filter(([name]) => !waived.has(name)));
  /** @type {{ matchingUrlPattern?: string, assertions: Record<string, [string, Record<string, unknown>]> }[]} */
  const matrix = [{ assertions: kept }];
  for (const name of waived) {
    const urls = WAIVERS.filter((waiver) => waiver.assertions.includes(name)).map((waiver) =>
      escapeRegExp(`${PERF_WEB_URL}${waiver.path}`),
    );
    matrix.push({
      matchingUrlPattern: `^(?!(?:${urls.join('|')})/?$)`,
      assertions: { [name]: assertions[name] },
    });
  }
  return matrix;
}

/** @param {Record<string, number>} threshold @returns {[string, Record<string, unknown>]} */
const onMedian = (threshold) => ['error', { ...threshold, aggregationMethod: 'median' }];
/** @type {[string, Record<string, unknown>]} */
const inEveryRun = ['error', { minScore: 1, aggregationMethod: 'pessimistic' }];

/**
 * @param {object} options
 * @param {'mobile' | 'desktop'} options.name The folder of the reports in .lighthouseci.
 * @param {Record<string, unknown>} options.settings The settings of Lighthouse beyond simulated throttling.
 * @param {number} options.performance The lowest performance score, 0 to 1.
 * @param {Record<string, number>} options.metrics The highest value of each metric, by audit id, in ms but for CLS.
 */
function lighthouseConfig({ name, settings, performance, metrics }) {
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

  return {
    ci: {
      collect: {
        url: MEASURED_PATHS.map((path) => `${PERF_WEB_URL}${path}`),
        numberOfRuns: NUMBER_OF_RUNS,
        settings: { ...settings, throttlingMethod: 'simulate' },
      },
      assert: { assertMatrix: assertMatrix(assertions) },
      upload: { target: 'filesystem', outputDir: `${REPORT_DIR}/${name}` },
    },
  };
}

module.exports = { lighthouseConfig, REPORT_DIR };
