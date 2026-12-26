// The smoothness check of AC40 (NFR2 of PCAR-8, plan "Measuring speed and smoothness"): Playwright drives the stable
// Google Chrome, not the Chromium of Playwright, over the Chrome DevTools Protocol, scrolls each measured page from the
// top to the bottom while Chrome records a trace, and trace-frames.mjs judges the frames of the trace.
// - mobile: 390 × 844 at DPR 3, CPU 4 times slower, 4G, a synthetic mouse wheel scroll;
// - desktop: 1440 × 900, Wi-Fi, a synthetic mouse wheel scroll.
// Both scroll with the wheel: on Chrome for Windows, a synthetic touch gesture fires touchstart and never touchmove,
// so it never scrolls the page. The wheel scrolls it on Windows and on the Linux runner of CI alike, and the mobile
// profile keeps its screen, CPU and network.
// Each page and device runs 3 times, after one scroll that is not judged and warms the browser up, and every run must
// pass. A run whose gesture did not take the page to its end
// fails too: it measured no scroll. The traces go to .perf-traces/, an artifact of the run in CI (AC41).
//
// Run `next build` first, then: node scripts/perf/smoothness.mjs (pnpm run perf:smoothness). It needs Google Chrome.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { chromium } from '@playwright/test';

import measuredPages from './measured-pages.cjs';
import { startMeasureServer } from './serve.mjs';
import {
  analyzeFrames,
  describeResult,
  readTrace,
  SCROLL_END_MARK,
  SCROLL_START_MARK,
} from './trace-frames.mjs';

export const TRACE_DIR = '.perf-traces';
export const RUNS = 3;
/** The pages of measured-pages.cjs: /en, /ja, the route page and the tour page of the stub api, and the Contact page. */
export const PAGES = measuredPages.MEASURED_PATHS;
/** The categories of NFR2: the timeline and the frames of DevTools. */
export const TRACE_CATEGORIES = [
  'devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
];
/** The speed of the synthetic gestures, Chrome's own default. */
const SCROLL_SPEED_PX_PER_S = 800;
/** The page must end within this many pixels of its bottom for the run to count. */
const SCROLL_END_TOLERANCE_PX = 2;
/** The time the page gets after `load` to settle before the scroll. */
const SETTLE_MS = 1000;

/** What the run answers to the map of the Contact page: a page of the same size, with none of the scripts of Google. */
const STATIC_MAP = '<!doctype html><title>Map</title><body style="margin:0;background:#e8eaed">';

/** The frame of Google Maps, which no run loads: the check needs no network, and judges the frames of the web alone. */
export function isGoogleMaps(url) {
  return url.hostname === 'www.google.com' && url.pathname.startsWith('/maps/');
}

const kbps = (value) => (value * 1000) / 8;
/** The 4G of DevTools ("Fast 4G"): 165 ms of latency, 9 Mbit/s down, 1.5 Mbit/s up, with its 0.9 factor. */
const NETWORK_4G = {
  latency: 165,
  downloadThroughput: kbps(9000 * 0.9),
  uploadThroughput: kbps(1500 * 0.9),
};
/** Wi-Fi: 2 ms, 30 Mbit/s down, 15 Mbit/s up. */
const NETWORK_WIFI = {
  latency: 2,
  downloadThroughput: kbps(30_000),
  uploadThroughput: kbps(15_000),
};

export const DEVICES = {
  mobile: {
    context: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    },
    cpuThrottlingRate: 4,
    network: NETWORK_4G,
    gestureSourceType: 'mouse',
  },
  desktop: {
    context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    cpuThrottlingRate: 1,
    network: NETWORK_WIFI,
    gestureSourceType: 'mouse',
  },
};

/** Ends the trace of `cdp` and writes it to `path` as Chrome streams it, so a large trace never sits in memory twice. */
async function endTrace(cdp, path) {
  const complete = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.end');
  const { stream } = await complete;
  const chunks = [];
  for (;;) {
    const { data, eof, base64Encoded } = await cdp.send('IO.read', { handle: stream });
    chunks.push(Buffer.from(data, base64Encoded ? 'base64' : 'utf8'));
    if (eof) break;
  }
  await cdp.send('IO.close', { handle: stream });
  writeFileSync(path, Buffer.concat(chunks));
}

/**
 * One run: opens `url` on `device`, scrolls it from top to bottom under a trace written to `tracePath`, and judges
 * the trace. With no `tracePath`, the run only warms the browser up, and resolves to undefined.
 */
async function measure(browser, device, url, tracePath) {
  const context = await browser.newContext(device.context);
  try {
    await context.route(isGoogleMaps, (route) =>
      route.fulfill({ contentType: 'text/html', body: STATIC_MAP }),
    );
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...device.network });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: device.cpuThrottlingRate });

    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(SETTLE_MS);
    const distance = await page.evaluate(() => {
      window.scrollTo(0, 0);
      return document.scrollingElement.scrollHeight - window.innerHeight;
    });
    if (distance <= 0) {
      return {
        ...analyzeFrames([]),
        ok: false,
        problems: ['the page is no taller than the screen: nothing to scroll'],
      };
    }

    const { width, height } = device.context.viewport;
    if (tracePath) {
      await cdp.send('Tracing.start', {
        traceConfig: { includedCategories: TRACE_CATEGORIES, recordMode: 'recordAsMuchAsPossible' },
        transferMode: 'ReturnAsStream',
      });
    }
    await page.evaluate((label) => console.timeStamp(label), SCROLL_START_MARK);
    // A wheel gesture with yDistance < 0 turns down and scrolls the page down.
    await cdp.send('Input.synthesizeScrollGesture', {
      x: Math.round(width / 2),
      y: Math.round(height * 0.75),
      yDistance: -distance,
      gestureSourceType: device.gestureSourceType,
      speed: SCROLL_SPEED_PX_PER_S,
      preventFling: true,
    });
    await page.evaluate((label) => console.timeStamp(label), SCROLL_END_MARK);
    if (!tracePath) return undefined;
    await endTrace(cdp, tracePath);

    const scrolled = await page.evaluate(() => window.scrollY);
    const result = analyzeFrames(readTrace(tracePath));
    if (scrolled < distance - SCROLL_END_TOLERANCE_PX) {
      return {
        ...result,
        ok: false,
        problems: [
          ...result.problems,
          `the ${device.gestureSourceType} gesture took the page to ${Math.round(scrolled)} of ${distance} px: the run measured no full scroll`,
        ],
      };
    }
    return result;
  } finally {
    await context.close();
  }
}

/** Every run of every page on every device; resolves to whether all passed. */
export async function runSmoothness({ log = console.log } = {}) {
  rmSync(TRACE_DIR, { recursive: true, force: true });
  mkdirSync(TRACE_DIR, { recursive: true });
  const server = await startMeasureServer();
  const results = [];
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      log(
        `smoothness: Google Chrome ${browser.version()}, ${RUNS} runs of ${PAGES.join(', ')} on ${Object.keys(DEVICES).join(', ')}`,
      );
      for (const [name, device] of Object.entries(DEVICES)) {
        // One scroll that is not judged, first: the first scroll of a new browser on a device drops frames while the
        // GPU process of Chrome warms up, whatever the page, and a visitor's browser is never that cold.
        await measure(browser, device, `${server.url}${PAGES[0]}`);
        for (const path of PAGES) {
          for (let run = 1; run <= RUNS; run += 1) {
            const label = `${name} ${path} run ${run}`;
            const tracePath = join(TRACE_DIR, `${name}${path.replaceAll('/', '-')}-run${run}.json`);
            const result = await measure(browser, device, `${server.url}${path}`, tracePath);
            results.push({ device: name, path, run, trace: tracePath, ...result });
            log(describeResult(label, result));
          }
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    await server.stop();
  }
  writeFileSync(join(TRACE_DIR, 'summary.json'), `${JSON.stringify(results, null, 2)}\n`);
  const failed = results.filter((result) => !result.ok).length;
  log(
    failed === 0
      ? `smoothness: all ${results.length} runs pass`
      : `smoothness: ${failed} of ${results.length} runs fail`,
  );
  return failed === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit((await runSmoothness()) ? 0 : 1);
}
