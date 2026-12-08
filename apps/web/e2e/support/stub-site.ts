import { type ChildProcess, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync } from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';

// A web of its own, built and started next to the one Playwright runs, with its API_URL on a stub api the test drives.
// The web Playwright starts reads the real api, which a test cannot stop; AC25 and AC31 need an api that does not
// answer, then answers with chosen values, and AC30 an api whose values change while the web holds the old ones, with
// the secret of the revalidation webhook of the web (PCAR-35). A second `next dev` cannot run in the same folder (Next locks its build
// folder), so this builds once and runs the standalone server, as the Dockerfile does. `next build` keeps `.next/dev`,
// so the dev server of the other tests runs on. Ports move with AO_PORT_OFFSET, like those of the other apps.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
export const STUB_WEB_PORT = 3060 + OFFSET;
export const STUB_API_PORT = 3061 + OFFSET;
export const STUB_WEB_URL = `http://localhost:${STUB_WEB_PORT}`;
/** The secret of the revalidation webhook of this web, new for each run: the test calls the webhook as the api does. */
export const STUB_REVALIDATE_SECRET = randomBytes(32).toString('hex');

/** What the stub api does with `GET /api/v1/site-settings`: hold the request with no answer, or answer this body. */
export type StubApiMode = { kind: 'hang' } | { kind: 'answer'; body: unknown };

export interface StubApi {
  setMode(mode: StubApiMode): void;
  close(): Promise<void>;
}

/** Starts the stub api; it holds every request until a test gives it a body to answer. */
export async function startStubApi(): Promise<StubApi> {
  let mode: StubApiMode = { kind: 'hang' };
  const held = new Set<ServerResponse>();
  const server: Server = createServer((request, response) => {
    if (request.url !== '/api/v1/site-settings') {
      response.writeHead(404).end();
      return;
    }
    if (mode.kind === 'hang') {
      held.add(response);
      response.on('close', () => held.delete(response));
      return;
    }
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-cache' });
    response.end(JSON.stringify(mode.body));
  });
  await new Promise<void>((resolve) => server.listen(STUB_API_PORT, resolve));

  return {
    setMode(next) {
      mode = next;
    },
    close() {
      for (const response of held) response.destroy();
      server.closeAllConnections();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

/** Runs a command to its end, and fails with the end of its output when it fails. */
function run(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    const keep = (chunk: Buffer) => {
      output = (output + chunk.toString()).slice(-4000);
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${args.join(' ')} exited with ${code}:\n${output}`)),
    );
  });
}

function webEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: '1',
    API_URL: `http://localhost:${STUB_API_PORT}`,
    SITE_URL: STUB_WEB_URL,
    REVALIDATE_SECRET: STUB_REVALIDATE_SECRET,
    PORT: String(STUB_WEB_PORT),
    HOSTNAME: 'localhost',
  };
}

/**
 * Builds the web in `webDir` with `next build`, which keeps the `.next/dev` of the running dev server, then copies
 * `.next/static` and `public` next to the standalone server, as the Dockerfile does: the standalone output leaves them
 * out, and without them the page has no CSS.
 */
export async function buildWeb(webDir: string): Promise<void> {
  const next = join(webDir, 'node_modules', 'next', 'dist', 'bin', 'next');
  await run(process.execPath, [next, 'build'], webDir, { ...webEnv(), NODE_ENV: 'production' });
  const standalone = join(webDir, '.next', 'standalone', 'apps', 'web');
  cpSync(join(webDir, '.next', 'static'), join(standalone, '.next', 'static'), { recursive: true });
  if (existsSync(join(webDir, 'public'))) {
    cpSync(join(webDir, 'public'), join(standalone, 'public'), { recursive: true });
  }
}

/** Starts the standalone server of the build, and resolves once it answers. */
export async function startWeb(webDir: string): Promise<ChildProcess> {
  const server = join(webDir, '.next', 'standalone', 'apps', 'web', 'server.js');
  const child = spawn(process.execPath, [server], {
    cwd: webDir,
    env: { ...webEnv(), NODE_ENV: 'production' },
    stdio: 'ignore',
  });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      await fetch(`${STUB_WEB_URL}/robots.txt`);
      return child;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  child.kill();
  throw new Error(`the standalone web did not answer on ${STUB_WEB_URL}`);
}
