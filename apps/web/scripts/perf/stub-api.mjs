// The stub api of the perf server (PCAR-32): a small Node server that answers `GET /api/v1/site-settings` as the API
// Contract of PCAR-8 says, with all 6 contact channels, so the page measured has every button a real one has, and the
// perf job of CI needs no Postgres. The values are the fictional ones of the Development seed (NFR19 of PCAR-8): the
// 555-01xx numbers kept for fiction, and an ID on the .test domain.
//
// Run alone: node scripts/perf/stub-api.mjs, on PERF_API_PORT of perf-ports.cjs.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

import ports from './perf-ports.cjs';

const SITE_SETTINGS_PATH = '/api/v1/site-settings';

export const PERF_SITE_SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: {
    whatsapp: '15555550100',
    zalo: '15555550101',
    phone: '15555550102',
    messenger: 'lanterndrivers.test',
    kakaotalk: 'lanterndrivers.test',
    line: 'lanterndrivers.test',
  },
  updatedAt: '2026-12-05T03:42:00Z',
};

/**
 * @typedef {object} StubApi
 * @property {string} url The origin the stub api answers on.
 * @property {() => Promise<void>} close Stops the stub api.
 */

/**
 * Starts the stub api on a port of localhost; port 0 takes a free one.
 * @param {number} port
 * @returns {Promise<StubApi>}
 */
export async function startStubApi(port) {
  const body = JSON.stringify(PERF_SITE_SETTINGS);
  const server = createServer((request, response) => {
    if (request.method !== 'GET' || request.url !== SITE_SETTINGS_PATH) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-cache' });
    response.end(body);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, 'localhost', () => resolve(undefined));
  });
  const address = server.address();
  const boundPort = typeof address === 'object' && address !== null ? address.port : port;

  return {
    url: `http://localhost:${boundPort}`,
    close() {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const api = await startStubApi(ports.PERF_API_PORT);
  console.log(`stub api: ${api.url}${SITE_SETTINGS_PATH}`);
}
