// The measurement server of the plan of PCAR-8 ("Measuring speed and smoothness"): the standalone build of the web,
// with `.next/static` and `public` copied next to it as apps/web/Dockerfile does, run by
// `node .next/standalone/apps/web/server.js` with SITE_URL, SITE_INDEXING=true and fake GA4 and Google Ads IDs, and
// API_URL on the stub api of stub-api.mjs. Run `next build` first.
//
// The web listens on 3000 and the stub on 3001, moved by AO_PORT_OFFSET as every app of the project is, or on
// PERF_WEB_PORT and PERF_API_PORT.
//
// Run alone, until Ctrl+C: node scripts/perf/serve.mjs
import { spawn } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { startStubApi } from './stub-api.mjs';

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const STANDALONE_APP = join(WEB_DIR, '.next', 'standalone', 'apps', 'web');

/** Measurement IDs in the right format that belong to no property (NFR1): the cost of the Google scripts is measured. */
export const FAKE_GA4_MEASUREMENT_ID = 'G-TEST000000';
export const FAKE_GOOGLE_ADS_ID = 'AW-000000000';

const READY_PATH = '/en';
const READY_TIMEOUT_MS = 60_000;
const READY_POLL_MS = 250;

const offset = (env) => Number(env.AO_PORT_OFFSET) || 0;

/** The ports of the web and of the stub api, from `env`. */
export function measurePorts(env = process.env) {
  return {
    web: Number(env.PERF_WEB_PORT) || 3000 + offset(env),
    api: Number(env.PERF_API_PORT) || 3001 + offset(env),
  };
}

/** The variables of the standalone server: those of NFR15 the measured page needs, on the measurement ports. */
export function measureEnv({ web, api }, base = process.env) {
  const siteUrl = `http://127.0.0.1:${web}`;
  return {
    ...base,
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    // Git Bash sets HOSTNAME to the name of the machine, which the server would listen on.
    HOSTNAME: '127.0.0.1',
    PORT: String(web),
    SITE_URL: siteUrl,
    SITE_INDEXING: 'true',
    API_URL: `http://127.0.0.1:${api}`,
    GA4_MEASUREMENT_ID: FAKE_GA4_MEASUREMENT_ID,
    GOOGLE_ADS_ID: FAKE_GOOGLE_ADS_ID,
  };
}

/** Puts `.next/static` and `public` next to the standalone server, as the final stage of the Dockerfile does. */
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
}

async function waitUntilReady(url, child) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`The web server stopped with code ${child.exitCode} before it answered`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, READY_POLL_MS));
  }
  throw new Error(`The web server did not answer ${url} within ${READY_TIMEOUT_MS / 1000} s`);
}

/**
 * Starts the stub api and the standalone web, and resolves once the web answers `/en`. `stop()` ends both. The output
 * of the web goes to this process, so a failed start shows its reason.
 */
export async function startMeasureServer(ports = measurePorts()) {
  prepareStandalone();
  const api = await startStubApi(ports.api);
  const env = measureEnv(ports);
  const child = spawn(process.execPath, ['server.js'], {
    cwd: STANDALONE_APP,
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  const stop = async () => {
    if (child.exitCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await new Promise((resolve) => api.close(resolve));
  };
  try {
    await waitUntilReady(`${env.SITE_URL}${READY_PATH}`, child);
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
