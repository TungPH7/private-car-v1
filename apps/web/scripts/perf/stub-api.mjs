// The stub api of the measurement server (plan of PCAR-8, "Measuring speed and smoothness"), read by the web that
// `perf:lighthouse` (PCAR-32) and `perf:smoothness` (PCAR-33) measure: a small Node server, so the measured pages have
// every part they have for real and the perf job of CI needs no Postgres. It answers, as the api does:
// - `GET /api/v1/site-settings` as the API Contract "Cài đặt site" of PCAR-8 says, and "Cài đặt site công
//   khai, phần thêm" of PCAR-152 say, with all seven contact channels and what the Contact page shows;
// - `GET /api/v1/routes?locale=` and `GET /api/v1/routes/{slug}?locale=` as the API Contract "Tuyến công khai" of
//   PCAR-52 says, with the routes of stub-routes.mjs (AC32, NFR8 of PCAR-52): 400 for a language the web does not
//   have, 404 for a route it does not have in that language;
// - `GET /api/v1/tours?locale=`, `GET /api/v1/tours/{slug}?locale=` and `GET /api/v1/hourly-packages` as the API Contracts
//   "Tour công khai" and "Gói thuê theo giờ công khai" of PCAR-104 say, with the day trips of stub-tours.mjs and no
//   hourly package (AC10, NFR7 of PCAR-104);
// - `GET /api/v1/vehicle-types?locale=` and `GET /api/v1/drivers?locale=` as the API Contracts "Loại xe công khai" and
//   "Tài xế công khai" of PCAR-154 say, with the fleet of stub-fleet.mjs in every language (NFR1 of PCAR-154);
// - `GET /api/v1/driver-photos/{key}-{small|large}.jpg` with the photo of the drivers, cached as the api caches it;
// - `GET /api/v1/media/{key}.jpg` with the fixture images of stub-routes.mjs, cached as the api caches them.
// Any other request gets the 404 problem+json of the api. It listens on the loopback address only.
//
// Run alone: node scripts/perf/stub-api.mjs [port], on PERF_API_PORT of perf-ports.cjs by default.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

import ports from './perf-ports.cjs';
import { driverList, stubDriverPhoto, vehicleTypeList } from './stub-fleet.mjs';
import {
  emptyRouteList,
  STUB_ROUTE_DETAIL,
  STUB_ROUTE_LIST,
  STUB_ROUTE_LOCALE,
  STUB_WECHAT_QR,
  stubImage,
} from './stub-routes.mjs';
import {
  emptyTourList,
  STUB_HOURLY_PACKAGES,
  STUB_TOUR_DETAIL,
  STUB_TOUR_LIST,
} from './stub-tours.mjs';

export const SITE_SETTINGS_PATH = '/api/v1/site-settings';
const ROUTES_PATH = '/api/v1/routes';
const TOURS_PATH = '/api/v1/tours';
const HOURLY_PACKAGES_PATH = '/api/v1/hourly-packages';
/** The list of each part of the fleet, by its path: the same in every language, its texts in English. */
const FLEET_LISTS = new Map([
  ['/api/v1/vehicle-types', vehicleTypeList],
  ['/api/v1/drivers', driverList],
]);
const MEDIA_PATH = /^\/api\/v1\/media\/([^/]+)\.jpg$/;

/** The languages of the web (`app.locales`): the api answers 400 to any other. */
const LOCALES = new Set(['en', 'vi', 'ko', 'zh', 'ja', 'fr']);

/**
 * The settings the stub answers, one value for each channel in the formats of the API Contract. They are the fictional
 * values of the Development seed (NFR19 of PCAR-8): the 555-01xx numbers kept for fiction, an ID and an email on the .test
 * domain, and the address of a sight.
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
    wechat: 'lanterndrivers.test',
  }),
  wechatQr: STUB_WECHAT_QR,
  openingMessages: Object.freeze({
    en: "Hello {brand}, I'd like to book a private car.",
    vi: 'Xin chào {brand}, tôi muốn đặt xe riêng.',
    ko: '안녕하세요 {brand}, 전용 차량을 예약하고 싶습니다.',
    zh: '您好 {brand}，我想预订包车。',
    ja: 'こんにちは {brand}、専用車を予約したいです。',
    fr: 'Bonjour {brand}, je souhaite réserver une voiture privée.',
  }),
  contactInfo: Object.freeze({
    address: 'Hoàng thành Huế (Đại Nội), đường 23 Tháng 8, Huế, Việt Nam',
    mapEmbedUrl:
      'https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d3826.3!2d107.5779!3d16.4698!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2s!4v1700000000000!5m2!1sen!2s',
    replyHours: Object.freeze({ from: '06:00', to: '22:00' }),
    email: 'hello@lanterndrivers.test',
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

/** How long the api lets a browser keep a photo of a place, and a photo of a driver (NFR9 of PCAR-154). */
const MEDIA_CACHE = 'public, max-age=31536000, immutable';
const DRIVER_PHOTO_CACHE = 'private, max-age=3600';

/** An image, with the headers the api gives one. */
function sendImage(response, bytes, cacheControl) {
  response.writeHead(200, {
    'Content-Type': 'image/jpeg',
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': String(bytes.length),
  });
  response.end(bytes);
}

/**
 * What the stub answers under the path of each list: the list and the one page it has, both in STUB_ROUTE_LOCALE, and
 * the list of a language with none.
 */
const COLLECTIONS = [
  {
    path: ROUTES_PATH,
    name: 'route',
    list: STUB_ROUTE_LIST,
    emptyList: emptyRouteList,
    detail: STUB_ROUTE_DETAIL,
    detailSlug: STUB_ROUTE_DETAIL.route.slug,
  },
  {
    path: TOURS_PATH,
    name: 'tour',
    list: STUB_TOUR_LIST,
    emptyList: emptyTourList,
    detail: STUB_TOUR_DETAIL,
    detailSlug: STUB_TOUR_DETAIL.tour.slug,
  },
];

/** The 400 of the api to a language the web does not have. */
function sendUnknownLocale(response, path, locale) {
  sendProblem(response, {
    status: 400,
    title: 'Bad Request',
    code: 'VALIDATION_FAILED',
    detail: `The stub api has no language ${locale}`,
    instance: path,
  });
}

/** The list of a collection, or its page of `slug`, in the language of the query. */
function answerCollection(response, collection, path, locale) {
  const slug = path === collection.path ? undefined : path.slice(collection.path.length + 1);
  if (!LOCALES.has(locale)) {
    sendUnknownLocale(response, path, locale);
    return;
  }
  if (slug === undefined) {
    send(
      response,
      200,
      'application/json',
      locale === STUB_ROUTE_LOCALE ? collection.list : collection.emptyList(locale),
    );
    return;
  }
  if (locale === STUB_ROUTE_LOCALE && slug === collection.detailSlug) {
    send(response, 200, 'application/json', collection.detail);
    return;
  }
  sendProblem(response, {
    status: 404,
    title: 'Not Found',
    code: 'RESOURCE_NOT_FOUND',
    detail: `The stub api has no ${collection.name} ${slug} in ${locale}`,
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
    const collection = COLLECTIONS.find(
      (candidate) => path === candidate.path || path.startsWith(`${candidate.path}/`),
    );
    if (collection !== undefined) {
      answerCollection(response, collection, path, url.searchParams.get('locale') ?? '');
      return;
    }
    if (path === HOURLY_PACKAGES_PATH) {
      send(response, 200, 'application/json', STUB_HOURLY_PACKAGES);
      return;
    }
    const fleetList = FLEET_LISTS.get(path);
    if (fleetList !== undefined) {
      const locale = url.searchParams.get('locale') ?? '';
      if (LOCALES.has(locale)) send(response, 200, 'application/json', fleetList(locale));
      else sendUnknownLocale(response, path, locale);
      return;
    }
    const image = stubImage(MEDIA_PATH.exec(path)?.[1] ?? '');
    if (image !== undefined) {
      sendImage(response, image, MEDIA_CACHE);
      return;
    }
    const driverPhoto = stubDriverPhoto(path);
    if (driverPhoto !== undefined) {
      sendImage(response, driverPhoto, DRIVER_PHOTO_CACHE);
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
