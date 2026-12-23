// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { annotation, lighthouseReport, median, smoothnessReport } from './ci-report.mjs';

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ci-report-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value));

/**
 * A preset folder as Lighthouse CI leaves it: a manifest, one report per run, and the assertion results. Each run gives
 * its page (/en when left out) and the figures that differ from the defaults.
 */
function writePreset(preset, { runs, failed = [] }) {
  const presetDir = join(dir, preset);
  mkdirSync(presetDir, { recursive: true });
  const manifest = runs.map((run, index) => {
    const {
      path = '/en',
      score = 1,
      fcp = 241,
      lcp = 1200.4,
      tbt = 0,
      cls = 0,
      speedIndex = 980,
    } = run;
    const { benchmarkIndex = 2455.6 } = run;
    const jsonPath = join(presetDir, `run-${index + 1}.json`);
    writeJson(jsonPath, {
      categories: { performance: { score } },
      audits: {
        'first-contentful-paint': { numericValue: fcp },
        'largest-contentful-paint': { numericValue: lcp },
        'total-blocking-time': { numericValue: tbt },
        'cumulative-layout-shift': { numericValue: cls },
        'speed-index': { numericValue: speedIndex },
      },
      environment: { benchmarkIndex },
    });
    // Lighthouse CI marks one run per page as representative; the report reads every run.
    return { url: `http://127.0.0.1:3070${path}`, isRepresentativeRun: index === 0, jsonPath };
  });
  writeJson(join(presetDir, 'manifest.json'), manifest);
  writeJson(join(presetDir, 'assertion-results.json'), [
    { passed: true, level: 'error', url: 'http://127.0.0.1:3070/en', auditId: 'speed-index' },
    ...failed,
  ]);
}

describe('lighthouseReport', () => {
  it('AC39 tables the median of each figure over the runs of each page, and names nothing when every threshold holds', () => {
    writePreset('mobile', {
      runs: [
        { score: 0.91, fcp: 812, tbt: 370.2, speedIndex: 1570, benchmarkIndex: 2400 },
        { score: 0.99, fcp: 790, tbt: 120.4, speedIndex: 950, benchmarkIndex: 2500 },
        { score: 0.97, fcp: 830, tbt: 224.4, speedIndex: 980, benchmarkIndex: 2455.6 },
        { path: '/ja', score: 1, fcp: 700 },
      ],
    });
    writePreset('desktop', { runs: [{}, {}, {}] });

    const { lines, annotations } = lighthouseReport(dir);

    // Score 97 of run 3, FCP 812 ms of run 1, TBT 224 ms of run 3, Speed Index 980 ms of run 3: medians of
    // different runs, never the worst run alone.
    expect(lines).toContain(
      '| mobile | /en | 3 | 97 | 812 ms | 1200 ms | 224 ms | 0.000 | 980 ms | 2456 |',
    );
    expect(lines).toContain(
      '| mobile | /ja | 1 | 100 | 700 ms | 1200 ms | 0 ms | 0.000 | 980 ms | 2456 |',
    );
    expect(lines).toContain(
      '| desktop | /en | 3 | 100 | 241 ms | 1200 ms | 0 ms | 0.000 | 980 ms | 2456 |',
    );
    expect(lines).toContain(
      'Each figure is its own median over the runs of the page, as AC39 is asserted.',
    );
    expect(lines).not.toContain('### Below the thresholds of AC39');
    expect(annotations).toEqual([]);
  });

  it('AC39 names each threshold that fell, as an error annotation and a line of the summary', () => {
    writePreset('mobile', { runs: [{ tbt: 310, fcp: 812, score: 0.94 }] });
    writePreset('desktop', {
      runs: [{ fcp: 316.2 }],
      failed: [
        {
          passed: false,
          level: 'error',
          url: 'http://127.0.0.1:3070/ja',
          auditId: 'first-contentful-paint',
          auditProperty: undefined,
          name: 'maxNumericValue',
          operator: '<=',
          expected: 300,
          actual: 316.2,
        },
      ],
    });

    const { lines, annotations } = lighthouseReport(dir);
    const text = 'desktop /ja: first-contentful-paint maxNumericValue expected <=300, found 316';

    expect(annotations).toEqual([
      { level: 'error', title: 'perf:lighthouse desktop', message: text },
    ]);
    expect(lines).toContain('### Below the thresholds of AC39');
    expect(lines).toContain(`- ${text}`);
  });

  it('AC39 names a figure between its warning and its blocking threshold as a warning, not as a threshold that fell', () => {
    writePreset('mobile', {
      runs: [{ score: 0.88 }],
      failed: [
        {
          passed: false,
          level: 'warn',
          url: 'http://127.0.0.1:3070/en',
          auditId: 'categories',
          auditProperty: 'performance',
          name: 'minScore',
          operator: '>=',
          expected: 0.9,
          actual: 0.88,
        },
      ],
    });

    const { lines, annotations } = lighthouseReport(dir);
    const text = 'mobile /en: categories.performance minScore expected >=0.9, found 0.88';

    expect(annotations).toEqual([
      { level: 'warning', title: 'perf:lighthouse mobile', message: text },
    ]);
    expect(lines).toContain('### Warnings, which block no merge');
    expect(lines).toContain(`- ${text}`);
    expect(lines).not.toContain('### Below the thresholds of AC39');
  });

  it('AC39 names a figure past both thresholds once, as an error', () => {
    const fcp = {
      passed: false,
      url: 'http://127.0.0.1:3070/en',
      auditId: 'first-contentful-paint',
      name: 'maxNumericValue',
      operator: '<=',
      actual: 1150,
    };
    writePreset('mobile', {
      runs: [{ fcp: 1150 }],
      failed: [
        { ...fcp, level: 'warn', expected: 900 },
        { ...fcp, level: 'error', expected: 1100 },
        // The same metric on another page is judged on its own.
        { ...fcp, url: 'http://127.0.0.1:3070/ja', level: 'warn', expected: 900, actual: 971 },
      ],
    });

    expect(lighthouseReport(dir).annotations).toEqual([
      {
        level: 'error',
        title: 'perf:lighthouse mobile',
        message: 'mobile /en: first-contentful-paint maxNumericValue expected <=1100, found 1150',
      },
      {
        level: 'warning',
        title: 'perf:lighthouse mobile',
        message: 'mobile /ja: first-contentful-paint maxNumericValue expected <=900, found 971',
      },
    ]);
  });

  it('says the script stopped before it measured when no report is left', () => {
    const { lines, annotations } = lighthouseReport(join(dir, 'missing'));

    expect(annotations).toHaveLength(1);
    expect(annotations[0].message).toMatch(/the script stopped before it measured/);
    expect(lines.at(-1)).toMatch(/^No report in/);
  });

  it('marks a preset with no manifest in the table', () => {
    writePreset('mobile', { runs: [{ tbt: 100, fcp: 800, score: 0.99 }] });

    expect(lighthouseReport(dir).lines).toContain('| desktop | – | no report | | | | | | | |');
  });
});

describe('median', () => {
  it('takes the middle value of an odd count and the mean of the two middle values of an even one, as Lighthouse CI does', () => {
    expect(median([0.91, 0.99, 0.97])).toBe(0.97);
    expect(median([370, 120, 224, 300])).toBe(262);
  });

  it('leaves out what is not a number, and gives nothing for no number', () => {
    expect(median([undefined, 5, null, 3, 4])).toBe(4);
    expect(median([undefined])).toBeUndefined();
  });
});

describe('smoothnessReport', () => {
  it('AC40 tables every run and names each run that failed', () => {
    mkdirSync(dir, { recursive: true });
    writeJson(join(dir, 'summary.json'), [
      {
        device: 'mobile',
        path: '/en',
        run: 1,
        ok: true,
        frames: 38,
        onTimePercent: 100,
        maxGapMs: 16.6,
        longestFrameMs: 12.2,
        problems: [],
      },
      {
        device: 'mobile',
        path: '/ja',
        run: 2,
        ok: false,
        frames: 38,
        onTimePercent: 97.4,
        maxGapMs: 42.6,
        longestFrameMs: 24.1,
        problems: ['1 of 38 frames not on time (late 1, dropped 0, partial 0)'],
      },
    ]);

    const { lines, annotations } = smoothnessReport(dir);

    expect(lines).toContain('| mobile | /en | 1 | PASS | 38 | 100% | 17 ms | 12 ms |');
    expect(lines).toContain('| mobile | /ja | 2 | FAIL | 38 | 97.4% | 43 ms | 24 ms |');
    expect(annotations).toEqual([
      {
        level: 'error',
        title: 'perf:smoothness mobile',
        message: '/ja run 2: 1 of 38 frames not on time (late 1, dropped 0, partial 0)',
      },
    ]);
  });

  it('says the script stopped before it judged every run when no summary is left', () => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'mobile-en-1.json'), '{}');

    const { lines, annotations } = smoothnessReport(dir);

    expect(annotations[0].message).toMatch(
      /\(1 file\(s\)\): the script stopped before it judged every run$/,
    );
    expect(lines.at(-1)).toMatch(/^No summary in/);
  });
});

describe('annotation', () => {
  it('writes a workflow command on one line', () => {
    expect(annotation({ level: 'error', title: 'perf:smoothness', message: 'a\nb\r\nc' })).toBe(
      '::error title=perf:smoothness::a b c',
    );
  });
});
