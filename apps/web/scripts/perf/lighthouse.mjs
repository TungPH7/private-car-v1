// `perf:lighthouse` of the web (PCAR-32; NFR1, AC39 and AC41 of PCAR-8): Lighthouse CI on the perf server, mobile then
// desktop, against the thresholds of lighthouserc.cjs and lighthouserc.desktop.cjs. Run it after the build:
//   node .ai-orchestrator/scripts/run.mjs web build
//   node .ai-orchestrator/scripts/run.mjs web perf:lighthouse
// Both presets always run, so one run names every score, metric and audit that fell. Each keeps its reports, the HTML
// and JSON of every run and its assertion results, in .lighthouseci/<preset>/, even when it fails, for the artifact of
// CI (AC41). The script fails when a threshold that blocks a merge is not met in either preset. A figure that is only past
// the stricter threshold of a warning is printed as a warning annotation, and fails nothing (PCAR-136).
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { annotation, lighthouseReport } from './ci-report.mjs';
import lighthouseConfig from './lighthouse-config.cjs';
import { startMeasureServer } from './serve.mjs';

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPORT_DIR = join(WEB_DIR, lighthouseConfig.REPORT_DIR);
const LHCI = createRequire(import.meta.url).resolve('@lhci/cli/src/cli.js');

const PRESETS = [
  { name: 'mobile', config: 'lighthouserc.cjs' },
  { name: 'desktop', config: 'lighthouserc.desktop.cjs' },
];

/** Runs a command of Lighthouse CI in the web folder, and resolves with its exit code. */
function lhci(command, config) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [LHCI, command, `--config=${config}`], {
      cwd: WEB_DIR,
      stdio: 'inherit',
    });
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? 1));
  });
}

/** Collects, asserts and keeps the reports of one preset, and resolves with whether it met every threshold. */
async function measure({ name, config }) {
  console.log(`\nperf:lighthouse: ${name}`);
  if ((await lhci('collect', config)) !== 0) return false;
  const asserted = await lhci('assert', config);
  const uploaded = await lhci('upload', config);
  const results = join(REPORT_DIR, 'assertion-results.json');
  if (existsSync(results)) copyFileSync(results, join(REPORT_DIR, name, 'assertion-results.json'));
  return asserted === 0 && uploaded === 0;
}

rmSync(REPORT_DIR, { recursive: true, force: true });
const server = await startMeasureServer();
const failed = [];
try {
  for (const preset of PRESETS) {
    if (!(await measure(preset))) failed.push(preset.name);
  }
} finally {
  await server.stop();
}

for (const item of lighthouseReport(REPORT_DIR).annotations) {
  // ci-report.mjs prints the errors, in the step after this one.
  if (item.level === 'warning') console.log(annotation(item));
}

if (failed.length > 0) {
  console.error(
    `\nperf:lighthouse: ${failed.join(' and ')} below the thresholds of AC39; the lines above name each one. ` +
      `Reports: ${REPORT_DIR}`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `\nperf:lighthouse: mobile and desktop meet every threshold of AC39 that blocks a merge. Reports: ${REPORT_DIR}`,
  );
}
