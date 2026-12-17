// The measurement server of the plan of PCAR-8 ("Measuring speed and smoothness"), shared by `perf:lighthouse`
// (PCAR-32) and `perf:smoothness` (PCAR-33): the standalone build of the web, with `.next/static` and `public` copied
// next to it as apps/web/Dockerfile does, run by `node .next/standalone/apps/web/server.js` with SITE_URL,
// SITE_INDEXING=true and fake GA4 and Google Ads IDs, and API_URL on the stub api of stub-api.mjs. Run `next build`
// first.
//
// Both servers listen on the loopback address, on the ports of perf-ports.cjs.
//
// Run alone, until Ctrl+C: node scripts/perf/serve.mjs
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import ports from './perf-ports.cjs';
import { startStubApi, STUB_SITE_SETTINGS } from './stub-api.mjs';

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const STANDALONE_APP = join(WEB_DIR, '.next', 'standalone', 'apps', 'web');
/** The node_modules of the install, at the root of the workspace, and of the standalone build. */
const INSTALLED_MODULES = join(WEB_DIR, '..', '..', 'node_modules');
const STANDALONE_MODULES = join(WEB_DIR, '.next', 'standalone', 'node_modules');
/** The pnpm folders of the native packages of sharp for Windows, such as `@img+sharp-win32-x64@0.35.5`. */
const SHARP_WINDOWS_PACKAGE = /^@img\+(sharp-win32-[^@]+)@/;

/** Measurement IDs in the right format that belong to no property (NFR1): the cost of the Google scripts is measured. */
export const FAKE_GA4_MEASUREMENT_ID = 'G-TEST000000';
export const FAKE_GOOGLE_ADS_ID = 'AW-000000000';

/** The ports of the web and of the stub api, from `env`. */
export const { measurePorts } = ports;

/** The pages both scripts measure, asked before they start so no run pays for a cold server. */
const WARM_UP_PATHS = ['/en', '/ja'];
/**
 * A page is ready once it has the WhatsApp link of the stub api. The first read of the api by a cold server may pass the
 * 2-second timeout of the web, which then shows its defaults, with no channel, for 60 seconds (NFR6): measuring then
 * would measure a page with no buttons. So the wait covers those 60 seconds.
 */
const READY_MARK = `https://wa.me/${STUB_SITE_SETTINGS.contactChannels.whatsapp}`;
const READY_TIMEOUT_MS = 120_000;
const READY_POLL_MS = 500;

/** The variables of the standalone server: those of NFR15 the measured page needs, on the measurement ports. */
export function measureEnv({ web, api }, base = process.env) {
  return {
    ...base,
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    // Git Bash sets HOSTNAME to the name of the machine, which the server would listen on.
    HOSTNAME: ports.PERF_HOST,
    PORT: String(web),
    SITE_URL: ports.originOf(web),
    SITE_INDEXING: 'true',
    API_URL: ports.originOf(api),
    GA4_MEASUREMENT_ID: FAKE_GA4_MEASUREMENT_ID,
    GOOGLE_ADS_ID: FAKE_GOOGLE_ADS_ID,
  };
}

/**
 * On Windows, the file tracing of Next copies the `.node` file of sharp into the standalone build but not the DLLs of
 * libvips next to it, which that file loads: sharp then fails to load, and next/image serves every image as it is,
 * the whole JPEG, so a local run measures a page heavier than the real one. Linux, where CI and the Docker image run,
 * keeps libvips in a package of its own, which the tracing copies (Task 10 of PCAR-52 checked the image serves WebP).
 * So, on Windows only, copy the DLLs the standalone build lacks from the install. Returns the files it copied.
 * @param {{ installed: string, standalone: string, platform?: string }} folders The two node_modules folders.
 * @returns {string[]}
 */
export function copySharpLibraries({ installed, standalone, platform = process.platform }) {
  const pnpmDir = join(standalone, '.pnpm');
  if (platform !== 'win32' || !existsSync(pnpmDir)) return [];
  const copied = [];
  for (const entry of readdirSync(pnpmDir)) {
    const name = SHARP_WINDOWS_PACKAGE.exec(entry)?.[1];
    if (name === undefined) continue;
    const lib = join('.pnpm', entry, 'node_modules', '@img', name, 'lib');
    const source = join(installed, lib);
    if (!existsSync(source)) continue;
    for (const file of readdirSync(source).filter((file) => file.endsWith('.dll'))) {
      const target = join(standalone, lib, file);
      if (existsSync(target)) continue;
      copyFileSync(join(source, file), target);
      copied.push(target);
    }
  }
  return copied;
}

/**
 * Puts `.next/static` and `public` next to the standalone server, as the final stage of the Dockerfile does, and, on
 * Windows, the DLLs of sharp. Empties the cache of optimized images, as a deploy does (NFR5 of PCAR-52), so every
 * measurement starts with none: the first run of a page pays for next/image, and the median of 3 leaves it out (plan of
 * PCAR-52, "Measuring speed and smoothness"), with no warm-up.
 */
function prepareStandalone() {
  if (!existsSync(join(STANDALONE_APP, 'server.js'))) {
    throw new Error(
      'No standalone build: run `node .ai-orchestrator/scripts/run.mjs web build` first',
    );
  }
  const staticDir = join(STANDALONE_APP, '.next', 'static');
  rmSync(staticDir, { recursive: true, force: true });
  cpSync(join(WEB_DIR, '.next', 'static'), staticDir, { recursive: true });
  if (existsSync(join(WEB_DIR, 'public'))) {
    cpSync(join(WEB_DIR, 'public'), join(STANDALONE_APP, 'public'), { recursive: true });
  }
  copySharpLibraries({ installed: INSTALLED_MODULES, standalone: STANDALONE_MODULES });
  rmSync(join(STANDALONE_APP, '.next', 'cache', 'images'), { recursive: true, force: true });
}

/** The status and the HTML of a page, or undefined while the server does not listen yet. */
async function pageOf(url) {
  try {
    const response = await fetch(url);
    return { status: response.status, html: await response.text() };
  } catch {
    return undefined;
  }
}

/**
 * Resolves once every warm-up page answers 200 with the settings of the stub api, and fails when one answers another
 * status, the server stops, or the time is up.
 */
async function waitUntilReady(siteUrl, child) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  for (const path of WARM_UP_PATHS) {
    const url = `${siteUrl}${path}`;
    for (;;) {
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(
          `The web server stopped (${child.exitCode ?? child.signalCode}) before it answered`,
        );
      }
      const page = await pageOf(url);
      if (page?.status === 200 && page.html.includes(READY_MARK)) break;
      if (page !== undefined && page.status !== 200) {
        throw new Error(`${url} answered ${page.status}`);
      }
      if (Date.now() > deadline) {
        throw new Error(
          `The web server did not show the settings of the stub api on ${url} within ${READY_TIMEOUT_MS / 1000} s`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, READY_POLL_MS));
    }
  }
}

/**
 * Starts the stub api and the standalone web, and resolves once the measured pages answer with the settings of the
 * stub. `stop()` ends both. The output of the web goes to this process, so a failed start shows its reason.
 * @returns {Promise<{ url: string, stop: () => Promise<void> }>}
 */
export async function startMeasureServer(measuredPorts = measurePorts()) {
  prepareStandalone();
  const api = await startStubApi(measuredPorts.api);
  const env = {
    ...measureEnv(measuredPorts),
    // A secret of this run only, so the server starts with no error about the webhook it never receives here.
    REVALIDATE_SECRET: randomBytes(32).toString('hex'),
  };
  const child = spawn(process.execPath, ['server.js'], {
    cwd: STANDALONE_APP,
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await api.close();
  };
  try {
    await waitUntilReady(env.SITE_URL, child);
  } catch (error) {
    await stop();
    throw error;
  }
  return { url: env.SITE_URL, stop };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const server = await startMeasureServer();
  console.log(`serve: the measurement server answers on ${server.url}; Ctrl+C stops it`);
  const shutdown = () => {
    void server.stop().then(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
