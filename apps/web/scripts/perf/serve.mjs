// The perf server (PCAR-32, "Measuring speed and smoothness" of the plan of PCAR-8): the standalone build of the web,
// run as apps/web/Dockerfile runs it, with the variables of a measured page. `.next/static` and `public` are copied next
// to the standalone server, which leaves them out. The web reads the stub api (stub-api.mjs), with every contact
// channel, so CI needs no Postgres; the indexing flag is on, and the GA4 and Google Ads IDs have the right format but
// belong to no property (NFR1), so the cost of the Google scripts is measured with no data sent anywhere.
//
// Run alone after the build: node scripts/perf/serve.mjs, until Ctrl+C.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import ports from './perf-ports.cjs';
import { PERF_SITE_SETTINGS, startStubApi } from './stub-api.mjs';

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const STANDALONE_DIR = join(WEB_DIR, '.next', 'standalone', 'apps', 'web');
const SERVER = join(STANDALONE_DIR, 'server.js');
/** The pages a run measures, asked before it so no run pays for a cold server. */
const WARM_UP_PATHS = ['/en', '/ja'];
/**
 * A page is ready once it has the WhatsApp link of the stub api. The first read of the api by a cold server may pass the
 * 2-second timeout of the web, which then shows its defaults, with no channel, for 60 seconds (NFR6): measuring then
 * would measure a page with no buttons. So the wait covers those 60 seconds.
 */
const READY_MARK = `https://wa.me/${PERF_SITE_SETTINGS.contactChannels.whatsapp}`;
const START_TIMEOUT_MS = 120_000;
const POLL_INTERVAL_MS = 500;

/** The variables of the measured page besides its URLs. */
const PERF_WEB_ENV = {
  NODE_ENV: 'production',
  NEXT_TELEMETRY_DISABLED: '1',
  SITE_INDEXING: 'true',
  GA4_MEASUREMENT_ID: 'G-TEST000000',
  GOOGLE_ADS_ID: 'AW-000000000',
};

/** Copies `.next/static` and `public` next to the standalone server, as the Dockerfile does. */
function prepareStandalone() {
  if (!existsSync(SERVER)) {
    throw new Error(
      'no standalone build of the web: run `node .ai-orchestrator/scripts/run.mjs web build` first',
    );
  }
  const staticDir = join(STANDALONE_DIR, '.next', 'static');
  rmSync(staticDir, { recursive: true, force: true });
  cpSync(join(WEB_DIR, '.next', 'static'), staticDir, { recursive: true });
  if (existsSync(join(WEB_DIR, 'public'))) {
    cpSync(join(WEB_DIR, 'public'), join(STANDALONE_DIR, 'public'), { recursive: true });
  }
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
async function waitUntilReady(child) {
  let exited = false;
  child.once('exit', () => {
    exited = true;
  });
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (const path of WARM_UP_PATHS) {
    const url = `${ports.PERF_WEB_URL}${path}`;
    for (;;) {
      const page = await pageOf(url);
      if (page?.status === 200 && page.html.includes(READY_MARK)) break;
      if (page !== undefined && page.status !== 200)
        throw new Error(`${url} answered ${page.status}`);
      if (exited) throw new Error('the standalone web stopped before it answered');
      if (Date.now() > deadline) {
        throw new Error(`the standalone web did not show the settings of the stub api on ${url}`);
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
  }
}

/**
 * Starts the stub api and the standalone web on the ports of perf-ports.cjs, and resolves once the measured pages
 * answer.
 * @returns {Promise<{ url: string, stop: () => Promise<void> }>}
 */
export async function startPerfServer() {
  prepareStandalone();
  const api = await startStubApi(ports.PERF_API_PORT);
  const web = spawn(process.execPath, [SERVER], {
    cwd: STANDALONE_DIR,
    env: {
      ...process.env,
      ...PERF_WEB_ENV,
      PORT: String(ports.PERF_WEB_PORT),
      HOSTNAME: 'localhost',
      SITE_URL: ports.PERF_WEB_URL,
      API_URL: ports.PERF_API_URL,
      // A secret of this run only, so the server starts with no error about the webhook it never receives here.
      REVALIDATE_SECRET: randomBytes(32).toString('hex'),
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  const stop = async () => {
    if (web.exitCode === null && web.signalCode === null) {
      web.kill();
      await once(web, 'exit');
    }
    await api.close();
  };

  try {
    await waitUntilReady(web);
  } catch (error) {
    await stop();
    throw error;
  }
  return { url: ports.PERF_WEB_URL, stop };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const server = await startPerfServer();
  console.log(`perf server: ${server.url}/en, Ctrl+C to stop`);
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      void server.stop().then(() => process.exit(0));
    });
  }
}
