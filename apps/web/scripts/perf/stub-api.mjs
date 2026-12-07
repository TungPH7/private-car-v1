// The stub api of the measurement server (plan of PCAR-8, "Measuring speed and smoothness"), read by the web that
// `perf:lighthouse` (PCAR-32) and `perf:smoothness` (PCAR-33) measure: a small Node server that answers
// `GET /api/v1/site-settings` as the API Contract "Cài đặt site" says, with all six contact channels, so the measured page
// has every button it has for real and the perf job of CI needs no Postgres. Any other request gets the 404
// problem+json of the api. It listens on the loopback address only.
//
// Run alone: node scripts/perf/stub-api.mjs [port], on PERF_API_PORT of perf-ports.cjs by default.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

import ports from './perf-ports.cjs';

export const SITE_SETTINGS_PATH = '/api/v1/site-settings';

/**
 * The settings the stub answers, one value for each channel in the formats of the API Contract. They are the fictional
 * values of the Development seed (NFR19 of PCAR-8): the 555-01xx numbers kept for fiction, and an ID on the .test domain.
 */
export const STUB_SITE_SETTINGS = Object.freeze({
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: Object.freeze({
    whatsapp: '15555550100',
    zalo: '15555550101',
    phone: '15555550102',
    messenger: 'lanterndrivers.test',
    kakaotalk: 'lanterndrivers.test',
    line: 'lanterndrivers.test',
  }),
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

/**
 * @typedef {object} StubApi
 * @property {string} url The origin the stub api answers on.
 * @property {() => Promise<void>} close Stops the stub api.
 */

/**
 * Starts the stub on the loopback address and resolves once it listens; port 0 takes a free one.
 * @param {number} port
 * @returns {Promise<StubApi>}
 */
export async function startStubApi(port) {
  const server = createServer(handleStubRequest);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, ports.PERF_HOST, () => resolve(undefined));
  });
  const address = server.address();
  const boundPort = typeof address === 'object' && address !== null ? address.port : port;

  return {
    url: ports.originOf(boundPort),
    close() {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const api = await startStubApi(Number(process.argv[2]) || ports.PERF_API_PORT);
  console.log(`stub-api: listening on ${api.url}${SITE_SETTINGS_PATH}`);
}
