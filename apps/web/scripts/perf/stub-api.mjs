// The stub api of the measurement server (plan of PCAR-8, "Measuring speed and smoothness"), read by the web that
// `perf:lighthouse` (PCAR-32) and `perf:smoothness` (PCAR-33) measure: a small Node server, so the measured pages have
// every part they have for real and the perf job of CI needs no Postgres. It answers, as the api does:
// - `GET /api/v1/site-settings` as the API Contract "Cài đặt site" of PCAR-8 says, with all six contact channels;
// - `GET /api/v1/routes?locale=` and `GET /api/v1/routes/{slug}?locale=` as the API Contract "Tuyến công khai" of
//   PCAR-52 says, with the routes of stub-routes.mjs (AC32, NFR8 of PCAR-52): 400 for a language the web does not
//   have, 404 for a route it does not have in that language;
// - `GET /api/v1/media/{key}.jpg` with the fixture images of stub-routes.mjs, cached as the api caches them.
// Any other request gets the 404 problem+json of the api. It listens on the loopback address only.
//
// Run alone: node scripts/perf/stub-api.mjs [port], on PERF_API_PORT of perf-ports.cjs by default.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

import ports from './perf-ports.cjs';
import {
  emptyRouteList,
  STUB_ROUTE_DETAIL,
  STUB_ROUTE_LIST,
  STUB_ROUTE_LOCALE,
  stubImage,
} from './stub-routes.mjs';

export const SITE_SETTINGS_PATH = '/api/v1/site-settings';
const ROUTES_PATH = '/api/v1/routes';
const MEDIA_PATH = /^\/api\/v1\/media\/([^/]+)\.jpg$/;

/** The languages of the web (`app.locales`): the api answers 400 to any other. */
const LOCALES = new Set(['en', 'vi', 'ko', 'zh', 'ja', 'fr']);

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

/** The problem+json of the api. */
function sendProblem(response, { status, title, code, detail, instance }) {
  send(response, status, 'application/problem+json', {
    type: 'about:blank',
    title,
    status,
    detail,
    instance,
    code,
  });
}

/** An image, with the headers of `GET /api/v1/media/{key}.jpg` of the api. */
function sendImage(response, bytes) {
  response.writeHead(200, {
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': String(bytes.length),
  });
  response.end(bytes);
}

/** The list of routes, or the route of `slug`, in the language of the query. */
function answerRoutes(response, path, slug, locale) {
  if (!LOCALES.has(locale)) {
    sendProblem(response, {
      status: 400,
      title: 'Bad Request',
      code: 'VALIDATION_FAILED',
      detail: `The stub api has no language ${locale}`,
      instance: path,
    });
    return;
  }
  if (slug === undefined) {
    send(
      response,
      200,
      'application/json',
      locale === STUB_ROUTE_LOCALE ? STUB_ROUTE_LIST : emptyRouteList(locale),
    );
    return;
  }
  if (locale === STUB_ROUTE_LOCALE && slug === STUB_ROUTE_DETAIL.route.slug) {
    send(response, 200, 'application/json', STUB_ROUTE_DETAIL);
    return;
  }
  sendProblem(response, {
    status: 404,
    title: 'Not Found',
    code: 'RESOURCE_NOT_FOUND',
    detail: `The stub api has no route ${slug} in ${locale}`,
    instance: path,
  });
}

/** The request handler of the stub, apart from its server so a test can call it. */
export function handleStubRequest(request, response) {
  const url = new URL(request.url ?? '/', 'http://stub.invalid');
  const path = url.pathname;
  if (request.method === 'GET') {
    if (path === SITE_SETTINGS_PATH) {
      send(response, 200, 'application/json', STUB_SITE_SETTINGS);
      return;
    }
    if (path === ROUTES_PATH || path.startsWith(`${ROUTES_PATH}/`)) {
      const slug = path === ROUTES_PATH ? undefined : path.slice(ROUTES_PATH.length + 1);
      answerRoutes(response, path, slug, url.searchParams.get('locale') ?? '');
      return;
    }
    const image = stubImage(MEDIA_PATH.exec(path)?.[1] ?? '');
    if (image !== undefined) {
      sendImage(response, image);
      return;
    }
  }
  sendProblem(response, {
    status: 404,
    title: 'Not Found',
    code: 'NOT_FOUND',
    detail: `The stub api of the measurement server has no ${request.method} ${path}`,
    instance: path,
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
