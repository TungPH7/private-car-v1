// The report of the job perf of ci.project.yml (PCAR-34; AC39–AC41 of PCAR-8): reads what perf:lighthouse or
// perf:smoothness of the web left in apps/web, writes a table of the figures to the summary of the job, and an error
// annotation for each threshold that fell, so the check of the PR names it. It only reports: the exit code of the
// script measured is what makes the check fail.
//   node .github/scripts/perf-report.mjs lighthouse
//   node .github/scripts/perf-report.mjs smoothness
// Without $GITHUB_STEP_SUMMARY, the summary goes to stdout.
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WEB_DIR = join('apps', 'web');
const LIGHTHOUSE_DIR = join(WEB_DIR, '.lighthouseci');
const TRACE_DIR = join(WEB_DIR, '.perf-traces');

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const ms = (value) => (typeof value === 'number' ? `${Math.round(value)} ms` : '–');
/** An annotation of the workflow log; its text stays on one line. */
const annotate = (level, title, message) =>
  console.log(`::${level} title=${title}::${String(message).replace(/\r?\n/g, ' ')}`);

/** The figures of the median run of each page of each preset, and the assertions that failed. */
function lighthouseReport() {
  const lines = ['## Lighthouse', ''];
  if (!existsSync(LIGHTHOUSE_DIR)) {
    annotate('error', 'perf:lighthouse', `no report in ${LIGHTHOUSE_DIR}: the script stopped before it measured`);
    return [...lines, `No report in \`${LIGHTHOUSE_DIR}\`: the script stopped before it measured.`];
  }
  lines.push(
    '| Preset | Page | Performance | FCP | LCP | TBT | CLS | Speed Index | benchmarkIndex |',
    '|---|---|---|---|---|---|---|---|---|',
  );
  const failures = [];
  for (const preset of ['mobile', 'desktop']) {
    const dir = join(LIGHTHOUSE_DIR, preset);
    const manifestPath = join(dir, 'manifest.json');
    if (!existsSync(manifestPath)) {
      lines.push(`| ${preset} | – | no report | | | | | | |`);
      continue;
    }
    for (const entry of readJson(manifestPath).filter((run) => run.isRepresentativeRun)) {
      const lhr = readJson(entry.jsonPath);
      const audit = (id) => lhr.audits[id]?.numericValue;
      const score = lhr.categories.performance?.score;
      lines.push(
        `| ${preset} | ${new URL(entry.url).pathname} | ${score == null ? '–' : Math.round(score * 100)} | ` +
          `${ms(audit('first-contentful-paint'))} | ${ms(audit('largest-contentful-paint'))} | ` +
          `${ms(audit('total-blocking-time'))} | ${audit('cumulative-layout-shift')?.toFixed(3) ?? '–'} | ` +
          `${ms(audit('speed-index'))} | ${Math.round(lhr.environment?.benchmarkIndex ?? 0) || '–'} |`,
      );
    }
    const resultsPath = join(dir, 'assertion-results.json');
    if (!existsSync(resultsPath)) continue;
    for (const result of readJson(resultsPath)) {
      if (result.passed || result.level !== 'error') continue;
      const id = result.auditProperty ? `${result.auditId}.${result.auditProperty}` : result.auditId;
      const found = typeof result.actual === 'number' && result.actual > 1 ? Math.round(result.actual) : result.actual;
      const text = `${preset} ${new URL(result.url).pathname}: ${id} ${result.name} expected ${result.operator}${result.expected}, found ${found}`;
      failures.push(text);
      annotate('error', `perf:lighthouse ${preset}`, text);
    }
  }
  lines.push('', 'Figures of the median run of each page.');
  if (failures.length > 0) lines.push('', '### Below the thresholds of AC39', '', ...failures.map((f) => `- ${f}`));
  return lines;
}

/** The figures of every run, and the problems of each run that failed. */
function smoothnessReport() {
  const lines = ['## Smoothness', ''];
  const summaryPath = join(TRACE_DIR, 'summary.json');
  if (!existsSync(summaryPath)) {
    const traces = existsSync(TRACE_DIR) ? readdirSync(TRACE_DIR).length : 0;
    annotate('error', 'perf:smoothness', `no summary in ${TRACE_DIR} (${traces} file(s)): the script stopped before it judged every run`);
    return [...lines, `No summary in \`${TRACE_DIR}\`: the script stopped before it judged every run.`];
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
    if (!run.ok) annotate('error', `perf:smoothness ${run.device}`, `${run.path} run ${run.run}: ${run.problems.join('; ')}`);
  }
  return lines;
}

const reports = { lighthouse: lighthouseReport, smoothness: smoothnessReport };
const report = reports[process.argv[2]];
if (!report) {
  console.error('Usage: node .github/scripts/perf-report.mjs <lighthouse|smoothness>');
  process.exit(2);
}
const markdown = `${report().join('\n')}\n`;
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
else process.stdout.write(markdown);
