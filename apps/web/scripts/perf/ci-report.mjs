// The report of the job perf of ci.project.yml (PCAR-34; AC39–AC41 of PCAR-8): reads what perf:lighthouse or
// perf:smoothness left in apps/web, writes a table of the figures to the summary of the job, and an error annotation
// for each threshold that fell, so the check of the PR names it. The summary also lists the warnings of Lighthouse, whose
// annotations perf:lighthouse printed itself. It only reports: the exit code of the script measured is what makes the
// check fail.
//   node apps/web/scripts/perf/ci-report.mjs lighthouse
//   node apps/web/scripts/perf/ci-report.mjs smoothness
// Without $GITHUB_STEP_SUMMARY, the summary goes to stdout.
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const LIGHTHOUSE_DIR = join(WEB_DIR, '.lighthouseci');
export const TRACE_DIR = join(WEB_DIR, '.perf-traces');

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const ms = (value) => (typeof value === 'number' ? `${Math.round(value)} ms` : '–');

/**
 * The median of the numbers given, as the aggregationMethod 'median' of Lighthouse CI takes it: the middle value, or the
 * mean of the two middle values for an even count. Undefined when there is no number.
 * @param {unknown[]} values
 */
export function median(values) {
  const sorted = values.filter((value) => typeof value === 'number').sort((a, b) => a - b);
  if (sorted.length === 0) return undefined;
  const middle = Math.floor((sorted.length - 1) / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle] + sorted[middle + 1]) / 2;
}

/** The figures of the table, each read from one report of Lighthouse. */
const FIGURES = {
  score: (lhr) => lhr.categories?.performance?.score,
  fcp: (lhr) => lhr.audits?.['first-contentful-paint']?.numericValue,
  lcp: (lhr) => lhr.audits?.['largest-contentful-paint']?.numericValue,
  tbt: (lhr) => lhr.audits?.['total-blocking-time']?.numericValue,
  cls: (lhr) => lhr.audits?.['cumulative-layout-shift']?.numericValue,
  speedIndex: (lhr) => lhr.audits?.['speed-index']?.numericValue,
  benchmarkIndex: (lhr) => lhr.environment?.benchmarkIndex,
};

/** An annotation of the workflow log; its text stays on one line. */
export const annotation = ({ level, title, message }) =>
  `::${level} title=${title}::${String(message).replace(/\r?\n/g, ' ')}`;

/** The audit of an assertion result of Lighthouse CI, with its property when it has one: categories.performance. */
const auditOf = ({ auditId, auditProperty }) =>
  auditProperty ? `${auditId}.${auditProperty}` : auditId;

/** The figure an assertion result judged: its audit on its page. */
const figureOf = (result) => `${result.url} ${auditOf(result)}`;

/**
 * The median of each figure over the runs of each page of each preset, as the assertions of AC39 compare them (NFR1), and
 * an error for each assertion that blocks a merge and failed, or a warning when only the stricter threshold of a figure
 * failed (PCAR-136). The medians may come from different runs.
 * @returns {{ lines: string[], annotations: { level: string, title: string, message: string }[] }}
 */
export function lighthouseReport(dir = LIGHTHOUSE_DIR) {
  const lines = ['## Lighthouse', ''];
  const annotations = [];
  if (!existsSync(dir)) {
    const message = `no report in ${dir}: the script stopped before it measured`;
    annotations.push({ level: 'error', title: 'perf:lighthouse', message });
    lines.push(`No report in \`${dir}\`: the script stopped before it measured.`);
    return { lines, annotations };
  }
  lines.push(
    '| Preset | Page | Runs | Performance | FCP | LCP | TBT | CLS | Speed Index | benchmarkIndex |',
    '|---|---|---|---|---|---|---|---|---|---|',
  );
  const failures = [];
  const warnings = [];
  for (const preset of ['mobile', 'desktop']) {
    const presetDir = join(dir, preset);
    const manifestPath = join(presetDir, 'manifest.json');
    if (!existsSync(manifestPath)) {
      lines.push(`| ${preset} | – | no report | | | | | | | |`);
      continue;
    }
    /** @type {Map<string, object[]>} The reports of the runs of each page, in the order of the manifest. */
    const runsByPage = new Map();
    for (const entry of readJson(manifestPath)) {
      const page = new URL(entry.url).pathname;
      if (!runsByPage.has(page)) runsByPage.set(page, []);
      runsByPage.get(page).push(readJson(entry.jsonPath));
    }
    for (const [page, lhrs] of runsByPage) {
      const m = Object.fromEntries(
        Object.entries(FIGURES).map(([name, read]) => [name, median(lhrs.map(read))]),
      );
      lines.push(
        `| ${preset} | ${page} | ${lhrs.length} | ${m.score == null ? '–' : Math.round(m.score * 100)} | ` +
          `${ms(m.fcp)} | ${ms(m.lcp)} | ${ms(m.tbt)} | ${m.cls?.toFixed(3) ?? '–'} | ` +
          `${ms(m.speedIndex)} | ${Math.round(m.benchmarkIndex ?? 0) || '–'} |`,
      );
    }
    const resultsPath = join(presetDir, 'assertion-results.json');
    if (!existsSync(resultsPath)) continue;
    const fell = readJson(resultsPath).filter((result) => !result.passed);
    const blocked = new Set(fell.filter(({ level }) => level === 'error').map(figureOf));
    for (const result of fell) {
      const warns = result.level === 'warn';
      // A figure past both of its thresholds is an error alone.
      if (warns && blocked.has(figureOf(result))) continue;
      const id = auditOf(result);
      const found =
        typeof result.actual === 'number' && result.actual > 1
          ? Math.round(result.actual)
          : result.actual;
      const text = `${preset} ${new URL(result.url).pathname}: ${id} ${result.name} expected ${result.operator}${result.expected}, found ${found}`;
      (warns ? warnings : failures).push(text);
      annotations.push({
        level: warns ? 'warning' : 'error',
        title: `perf:lighthouse ${preset}`,
        message: text,
      });
    }
  }
  lines.push('', 'Each figure is its own median over the runs of the page, as AC39 is asserted.');
  if (failures.length > 0) {
    lines.push('', '### Below the thresholds of AC39', '', ...failures.map((f) => `- ${f}`));
  }
  if (warnings.length > 0) {
    lines.push('', '### Warnings, which block no merge', '', ...warnings.map((w) => `- ${w}`));
  }
  return { lines, annotations };
}

/**
 * The figures of every run of smoothness, and an error for each run that failed.
 * @returns {{ lines: string[], annotations: { level: string, title: string, message: string }[] }}
 */
export function smoothnessReport(dir = TRACE_DIR) {
  const lines = ['## Smoothness', ''];
  const annotations = [];
  const summaryPath = join(dir, 'summary.json');
  if (!existsSync(summaryPath)) {
    const traces = existsSync(dir) ? readdirSync(dir).length : 0;
    const message = `no summary in ${dir} (${traces} file(s)): the script stopped before it judged every run`;
    annotations.push({ level: 'error', title: 'perf:smoothness', message });
    lines.push(`No summary in \`${dir}\`: the script stopped before it judged every run.`);
    return { lines, annotations };
  }
  lines.push(
    '| Device | Page | Run | Result | Frames | On time | Longest gap | Longest frame |',
    '|---|---|---|---|---|---|---|---|',
  );
  for (const run of readJson(summaryPath)) {
    lines.push(
      `| ${run.device} | ${run.path} | ${run.run} | ${run.ok ? 'PASS' : 'FAIL'} | ${run.frames} | ` +
        `${run.onTimePercent}% | ${ms(run.maxGapMs)} | ${ms(run.longestFrameMs)} |`,
    );
    if (!run.ok) {
      annotations.push({
        level: 'error',
        title: `perf:smoothness ${run.device}`,
        message: `${run.path} run ${run.run}: ${run.problems.join('; ')}`,
      });
    }
  }
  return { lines, annotations };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const reports = { lighthouse: lighthouseReport, smoothness: smoothnessReport };
  const report = reports[process.argv[2]];
  if (!report) {
    console.error('Usage: node apps/web/scripts/perf/ci-report.mjs <lighthouse|smoothness>');
    process.exit(2);
  }
  const { lines, annotations } = report();
  // perf:lighthouse printed its warnings as it ended, so they are not annotated twice.
  for (const item of annotations.filter(({ level }) => level === 'error')) {
    console.log(annotation(item));
  }
  const markdown = `${lines.join('\n')}\n`;
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  else process.stdout.write(markdown);
}
