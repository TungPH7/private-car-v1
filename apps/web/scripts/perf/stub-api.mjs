// The stub api of the measurement server (plan of PCAR-8, "Measuring speed and smoothness"): a small Node server that
// answers `GET /api/v1/site-settings` as the API Contract "Cài đặt site" says, with all six contact channels, so the
// measured page has every button it has for real and the perf job of CI needs no Postgres. Any other request gets the
// 404 problem+json of the api.
//
// Run alone: node scripts/perf/stub-api.mjs [port]
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export const SITE_SETTINGS_PATH = '/api/v1/site-settings';

/** The settings the stub answers: test values in the formats of the API Contract, one for each channel. */
export const STUB_SITE_SETTINGS = Object.freeze({
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: {
    whatsapp: '15555550100',
    zalo: '84900000000',
    messenger: 'lanterndrivers.test',
    kakaotalk: 'lanterndrivers.test',
    line: 'lanterndrivers.test',
    phone: '15555550100',
  },
  updatedAt: '2026-12-05T03:42:00Z',
});

function send(response, status, type, body) {
  response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  response.end(JSON.stringify(body));
}

/** The request handler of the stub, apart from its server so a test can call it. */
export function handleStubRequest(request, response) {
  const path = new URL(request.url ?? '/', 'http://stub.invalid').pathname;
  if (request.method === 'GET' && path === SITE_SETTINGS_PATH) {
    send(response, 200, 'application/json', STUB_SITE_SETTINGS);
    return;
  }
  send(response, 404, 'application/problem+json', {
    type: 'about:blank',
    title: 'Not Found',
    status: 404,
    detail: `The stub api of the measurement server has no ${request.method} ${path}`,
    instance: path,
    code: 'NOT_FOUND',
  });
}

/** Starts the stub on 127.0.0.1:<port> and resolves once it listens. */
export function startStubApi(port) {
  return new Promise((resolve, reject) => {
    const server = createServer(handleStubRequest);
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.argv[2]) || 3001 + (Number(process.env.AO_PORT_OFFSET) || 0);
  await startStubApi(port);
  console.log(`stub-api: listening on http://127.0.0.1:${port}${SITE_SETTINGS_PATH}`);
}
