// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { annotation, lighthouseReport, smoothnessReport } from './ci-report.mjs';

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ci-report-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value));

/** A preset folder as Lighthouse CI leaves it: a manifest, one report per run, and the assertion results. */
function writePreset(preset, { tbt, fcp, score, failed = [] }) {
  const presetDir = join(dir, preset);
  mkdirSync(presetDir, { recursive: true });
  const jsonPath = join(presetDir, 'en.json');
  writeJson(jsonPath, {
    categories: { performance: { score } },
    audits: {
      'first-contentful-paint': { numericValue: fcp },
      'largest-contentful-paint': { numericValue: 1200.4 },
      'total-blocking-time': { numericValue: tbt },
      'cumulative-layout-shift': { numericValue: 0 },
      'speed-index': { numericValue: 980 },
    },
    environment: { benchmarkIndex: 2455.6 },
  });
  writeJson(join(presetDir, 'manifest.json'), [
    { url: 'http://127.0.0.1:3070/en', isRepresentativeRun: true, jsonPath },
    { url: 'http://127.0.0.1:3070/en', isRepresentativeRun: false, jsonPath },
  ]);
  writeJson(join(presetDir, 'assertion-results.json'), [
    { passed: true, level: 'error', url: 'http://127.0.0.1:3070/en', auditId: 'speed-index' },
    { passed: false, level: 'warn', url: 'http://127.0.0.1:3070/en', auditId: 'unused-javascript' },
    ...failed,
  ]);
}

describe('lighthouseReport', () => {
  it('AC39 tables the median run of each page with its benchmarkIndex, and names nothing when every threshold holds', () => {
    writePreset('mobile', { tbt: 224.4, fcp: 812, score: 0.96 });
    writePreset('desktop', { tbt: 0, fcp: 241, score: 1 });

    const { lines, annotations } = lighthouseReport(dir);

    expect(lines).toContain(
      '| mobile | /en | 96 | 812 ms | 1200 ms | 224 ms | 0.000 | 980 ms | 2456 |',
    );
    expect(lines).toContain(
      '| desktop | /en | 100 | 241 ms | 1200 ms | 0 ms | 0.000 | 980 ms | 2456 |',
    );
    expect(lines).not.toContain('### Below the thresholds of AC39');
    expect(annotations).toEqual([]);
  });

  it('AC39 names each threshold that fell, as an error annotation and a line of the summary', () => {
    writePreset('mobile', { tbt: 310, fcp: 812, score: 0.94 });
    writePreset('desktop', {
      tbt: 0,
      fcp: 316.2,
      score: 1,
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

  it('says the script stopped before it measured when no report is left', () => {
    const { lines, annotations } = lighthouseReport(join(dir, 'missing'));

    expect(annotations).toHaveLength(1);
    expect(annotations[0].message).toMatch(/the script stopped before it measured/);
    expect(lines.at(-1)).toMatch(/^No report in/);
  });

  it('marks a preset with no manifest in the table', () => {
    writePreset('mobile', { tbt: 100, fcp: 800, score: 0.99 });

    expect(lighthouseReport(dir).lines).toContain('| desktop | – | no report | | | | | | |');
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
