import { type ChildProcess, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A web of its own, built and started next to the one Playwright runs, with its API_URL on a stub api the test drives.
// The web Playwright starts reads the real api, which a test cannot stop; AC25 and AC31 need an api that does not
// answer, then answers with chosen values, and AC30 an api whose values change while the web holds the old ones, with
// the secret of the revalidation webhook of the web (PCAR-35). A second `next dev` cannot run in the same folder (Next locks its build
// folder), so this builds once and runs the standalone server, as the Dockerfile does. `next build` keeps `.next/dev`,
// so the dev server of the other tests runs on. Ports move with AO_PORT_OFFSET, like those of the other apps.
//
// Two spec files may each start a stub site at the same time, in two workers (Epic PCAR-52: the route list on its own
// ports): the first one builds, the others wait for that build and run their own server of it, on their own ports.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;

/** The ports of a stub site: the standalone web, and the stub api it reads. */
export interface StubPorts {
  readonly web: number;
  readonly api: number;
}

/** The web on `web`, and its stub api on the next port, both moved by AO_PORT_OFFSET. */
const portsFrom = (web: number): StubPorts => ({ web: web + OFFSET, api: web + 1 + OFFSET });

/**
 * The ports of the stub site of each spec file, a pair of its own: the workers of Playwright run spec files at the same
 * time, and a stub api on a port already in use fails with EADDRINUSE (PCAR-98). A new spec file with a stub site takes
 * the next free pair here.
 */
export const STUB_SITE_PORTS = {
  siteSettings: portsFrom(3060),
  routeList: portsFrom(3062),
  routePage: portsFrom(3064),
  routeListSeo: portsFrom(3066),
  messageBar: portsFrom(3068),
  routesAccessibility: portsFrom(3070),
  dayTripsSeo: portsFrom(3072),
  dayTripsAccessibility: portsFrom(3074),
  dayTripPage: portsFrom(3076),
  dayTripPageSeo: portsFrom(3078),
  dayTripBooking: portsFrom(3080),
  hourlyCarHire: portsFrom(3082),
  // Epic PCAR-140: the pairs of its plan, section Testing.
  vndPrices: portsFrom(3084),
  routeJourney: portsFrom(3086),
  routeTop: portsFrom(3088),
  routePrices: portsFrom(3090),
  routeEnd: portsFrom(3092),
  routeContents: portsFrom(3094),
  routeLanguages: portsFrom(3096),
  // Epic PCAR-152: the pairs of its plan, from 3040.
  infoPages: portsFrom(3040),
  faq: portsFrom(3042),
  contact: portsFrom(3044),
  chatChooser: portsFrom(3046),
  // Epic PCAR-154: the pairs of its plan, from 3048.
  cars: portsFrom(3048),
  drivers: portsFrom(3050),
} as const satisfies Readonly<Record<string, StubPorts>>;

const DEFAULT_PORTS: StubPorts = STUB_SITE_PORTS.siteSettings;
export const STUB_WEB_URL = `http://localhost:${DEFAULT_PORTS.web}`;
/** The secret of the revalidation webhook of this web, new for each run: the test calls the webhook as the api does. */
export const STUB_REVALIDATE_SECRET = randomBytes(32).toString('hex');

/** What the stub api does with a request: hold it with no answer, or answer this body. */
export type StubApiMode = { kind: 'hang' } | { kind: 'answer'; body: unknown };

/**
 * What the stub api does with `GET /api/v1/routes?locale=`: hold the request with no answer, or answer the body of the
 * locale of the request. Until a test sets it, the route list answers 404, as any other path does.
 */
export type StubRouteListMode =
  | { kind: 'hang' }
  | { kind: 'answer'; bodyOf: (locale: string) => unknown };

/**
 * What the stub api does with `GET /api/v1/routes/{slug}?locale=`: hold the request with no answer, or answer the body
 * of the locale and the slug of the request, or 404 when that body is `null`. Until a test sets it, a route answers 404,
 * as any other path does.
 */
export type StubRouteMode =
  | { kind: 'hang' }
  | { kind: 'answer'; bodyOf: (locale: string, slug: string) => unknown };

/**
 * What the stub api does with `GET /api/v1/tours?locale=` (Epic PCAR-104): hold the request with no answer, or answer
 * the body of the locale of the request.
 */
export type StubTourListMode =
  | { kind: 'hang' }
  | { kind: 'answer'; bodyOf: (locale: string) => unknown };

/**
 * What the stub api does with `GET /api/v1/tours/{slug}?locale=` (Epic PCAR-104): hold the request with no answer, or
 * answer the body of the locale and the slug of the request, or 404 when that body is `null`. Until a test sets it, a
 * tour answers 404, as any other path does, or the answer of the upstream api.
 */
export type StubTourMode = StubRouteMode;

/**
 * The answer of `GET /api/v1/tours?locale=` with no tour: what the stub api answers until a test sets the mode of the
 * tours, so that the sitemap of a stub site, which reads the tours of every language, answers 200 as before Epic
 * PCAR-104. With an upstream api, the tours of its seed instead.
 */
export function noTours(locale: string) {
  return { locale, vndPerUsd: null, localesWithTours: [], tours: [] };
}

/**
 * The answer of `GET /api/v1/hourly-packages` with no package (Epic PCAR-104): what the stub api answers until a test
 * sets the mode of the packages, for the sitemap, as `noTours`. With an upstream api, the packages of its seed instead.
 */
export const NO_HOURLY_PACKAGES = { vndPerUsd: null, packages: [] };

/**
 * What the stub api does with `GET /api/v1/info-pages/{page}?locale=` (Epic PCAR-152): hold the request with no answer,
 * or answer the body of the locale and the page of the request, or 404 when that body is `null`.
 */
export type StubInfoPageMode = StubRouteMode;

/**
 * The answer of `GET /api/v1/info-pages/{page}?locale=` with a short text in every language: what the stub api answers
 * until a test sets the mode of the pages, for the sitemap, as `noTours`. With an upstream api, its drafts instead.
 */
export function shortInfoPage(locale: string, page: string) {
  return {
    page,
    locale,
    contentLocale: locale,
    locales: ['en', 'vi', 'ko', 'zh', 'ja', 'fr'],
    title: `Stub ${page}`,
    seoDescription: `Stub ${page}`,
    body: `The text of ${page}.`,
    contentUpdatedAt: '2026-12-26T10:00:00Z',
    image: null,
  };
}

/**
 * What the stub api does with `GET /api/v1/faq?locale=` (Epic PCAR-152): hold the request with no answer, or answer the
 * body of the locale of the request, or 404 when that body is `null`.
 */
export type StubFaqMode =
  | { kind: 'hang' }
  | { kind: 'answer'; bodyOf: (locale: string) => unknown };

/**
 * The answer of `GET /api/v1/faq?locale=` with one question in every language: what the stub api answers until a test
 * sets the mode of the FAQ, for the sitemap, as `noTours`. With an upstream api, its questions instead.
 */
export function shortFaq(locale: string) {
  return {
    locale,
    contentLocale: locale,
    locales: ['en', 'vi', 'ko', 'zh', 'ja', 'fr'],
    items: [{ id: 'stub-question', group: 'booking', question: 'Stub question?', answer: 'Yes.' }],
  };
}

/**
 * What the stub api does with `GET /api/v1/vehicle-types?locale=` (Epic PCAR-154): hold the request with no answer,
 * answer the body of the locale of the request, or fail with 500.
 */
export type StubVehicleTypesMode =
  | { kind: 'hang' }
  | { kind: 'fail' }
  | { kind: 'answer'; bodyOf: (locale: string) => unknown };

/** What the api says of a vehicle type whose details no admin has filled in yet (AC3 of PCAR-154). */
export const NO_CAR_DETAILS = {
  image: null,
  model: null,
  largeSuitcases: null,
  smallBags: null,
  amenities: [],
} as const;

/**
 * The answer of `GET /api/v1/vehicle-types?locale=` with two vehicle types nobody has filled in, as on a new Production:
 * what the stub api answers until a test sets their mode. With an upstream api, those of its seed instead.
 */
export function bareVehicleTypes(locale: string) {
  return {
    locale,
    vehicleTypes: [
      { code: 'seat-4', seats: 4, passengers: 3, ...NO_CAR_DETAILS },
      { code: 'seat-7', seats: 7, passengers: 6, ...NO_CAR_DETAILS },
    ],
  };
}

/** What the stub api does with `GET /api/v1/drivers?locale=` (Epic PCAR-154): as with the vehicle types. */
export type StubDriversMode = StubVehicleTypesMode;

/**
 * The answer of `GET /api/v1/drivers?locale=` with no driver, as on a new Production: what the stub api answers until a
 * test sets their mode, for the sitemap, as `noTours`. With an upstream api, the drivers of its seed instead.
 */
export function noDrivers(locale: string) {
  return { locale, drivers: [] };
}

export interface StubApi {
  /** The mode of `GET /api/v1/site-settings`. */
  setMode(mode: StubApiMode): void;
  /** The mode of `GET /api/v1/routes?locale=`. */
  setRouteListMode(mode: StubRouteListMode): void;
  /** The mode of `GET /api/v1/routes/{slug}?locale=` (Epic PCAR-52: the route page). */
  setRouteMode(mode: StubRouteMode): void;
  /** The mode of `GET /api/v1/tours?locale=` (Epic PCAR-104: the list of day trips). */
  setTourListMode(mode: StubTourListMode): void;
  /** The mode of `GET /api/v1/tours/{slug}?locale=` (Epic PCAR-104: the page of a tour). */
  setTourMode(mode: StubTourMode): void;
  /** The mode of `GET /api/v1/hourly-packages` (Epic PCAR-104: the hourly car hire). */
  setHourlyPackagesMode(mode: StubApiMode): void;
  /** The mode of `GET /api/v1/info-pages/{page}?locale=` (Epic PCAR-152: the information pages). */
  setInfoPageMode(mode: StubInfoPageMode): void;
  /** The mode of `GET /api/v1/faq?locale=` (Epic PCAR-152: the FAQ). */
  setFaqMode(mode: StubFaqMode): void;
  /** The mode of `GET /api/v1/vehicle-types?locale=` (Epic PCAR-154: the page of the cars). */
  setVehicleTypesMode(mode: StubVehicleTypesMode): void;
  /**
   * The mode of `GET /api/v1/drivers?locale=` (Epic PCAR-154: the page of the drivers). While it answers, a photo of
   * `GET /api/v1/driver-photos/{file}` that no driver of the answer has is a 404, as in the api (NFR9).
   */
  setDriversMode(mode: StubDriversMode): void;
  close(): Promise<void>;
}

const SITE_SETTINGS_PATH = '/api/v1/site-settings';
const ROUTE_LIST_PATH = '/api/v1/routes';
const ROUTE_PATH_PREFIX = `${ROUTE_LIST_PATH}/`;
const TOUR_LIST_PATH = '/api/v1/tours';
const TOUR_PATH_PREFIX = `${TOUR_LIST_PATH}/`;
const HOURLY_PACKAGES_PATH = '/api/v1/hourly-packages';
const INFO_PAGE_PATH_PREFIX = '/api/v1/info-pages/';
const FAQ_PATH = '/api/v1/faq';
const VEHICLE_TYPES_PATH = '/api/v1/vehicle-types';
const DRIVERS_PATH = '/api/v1/drivers';
const DRIVER_PHOTO_PATH = /^\/api\/v1\/driver-photos\/([0-9a-f]{32})-/;

/**
 * Passes a GET on to the api at `upstream`, path and query alike, and answers with its status, content type and body.
 * No header of the request goes on, and only the content type comes back.
 */
async function forward(upstream: string, path: string, response: ServerResponse): Promise<void> {
  try {
    const answer = await fetch(new URL(path, upstream));
    const type = answer.headers.get('content-type');
    response.writeHead(answer.status, type === null ? {} : { 'content-type': type });
    response.end(Buffer.from(await answer.arrayBuffer()));
  } catch {
    response.writeHead(502).end();
  }
}

/**
 * Starts the stub api on its port. It holds every request for the site settings until a test gives it a body to
 * answer, answers 404 for the route list until a test sets its mode, and no tour, no hourly package, a short text for each
 * information page, one question for the FAQ, two bare vehicle types and no driver until a test sets their modes.
 *
 * With `upstream`, the URL of a real api, every GET the stub does not answer itself goes on to that api: the routes,
 * places and images of its seed, while the test keeps the site settings, and so the holiday theme (PCAR-95, AC34).
 */
export async function startStubApi(
  port: number = DEFAULT_PORTS.api,
  upstream?: string,
): Promise<StubApi> {
  let mode: StubApiMode = { kind: 'hang' };
  let routeListMode: StubRouteListMode | undefined;
  let routeMode: StubRouteMode | undefined;
  let tourListMode: StubTourListMode | undefined;
  let tourMode: StubTourMode | undefined;
  let hourlyPackagesMode: StubApiMode | undefined;
  let infoPageMode: StubInfoPageMode | undefined;
  let faqMode: StubFaqMode | undefined;
  let vehicleTypesMode: StubVehicleTypesMode | undefined;
  let driversMode: StubDriversMode | undefined;
  const held = new Set<ServerResponse>();

  const hold = (response: ServerResponse) => {
    held.add(response);
    response.on('close', () => held.delete(response));
  };
  const answer = (response: ServerResponse, body: unknown) => {
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-cache' });
    response.end(JSON.stringify(body));
  };

  /** Answers one route, one tour or one information page, by the slug at the end of the path, in the locale of the request. */
  const answerDetail = (
    response: ServerResponse,
    detail: StubRouteMode,
    prefix: string,
    url: URL,
  ) => {
    if (detail.kind === 'hang') {
      hold(response);
      return;
    }
    const slug = decodeURIComponent(url.pathname.slice(prefix.length));
    const body = detail.bodyOf(url.searchParams.get('locale') ?? '', slug);
    if (body === null) response.writeHead(404).end();
    else answer(response, body);
  };

  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', `http://localhost:${port}`);
    if (url.pathname === SITE_SETTINGS_PATH) {
      if (mode.kind === 'hang') hold(response);
      else answer(response, mode.body);
      return;
    }
    if (url.pathname === ROUTE_LIST_PATH && routeListMode !== undefined) {
      if (routeListMode.kind === 'hang') hold(response);
      else answer(response, routeListMode.bodyOf(url.searchParams.get('locale') ?? ''));
      return;
    }
    if (url.pathname.startsWith(ROUTE_PATH_PREFIX) && routeMode !== undefined) {
      answerDetail(response, routeMode, ROUTE_PATH_PREFIX, url);
      return;
    }
    if (url.pathname.startsWith(TOUR_PATH_PREFIX) && tourMode !== undefined) {
      answerDetail(response, tourMode, TOUR_PATH_PREFIX, url);
      return;
    }
    if (url.pathname === TOUR_LIST_PATH && (tourListMode !== undefined || upstream === undefined)) {
      const tours: StubTourListMode = tourListMode ?? { kind: 'answer', bodyOf: noTours };
      if (tours.kind === 'hang') hold(response);
      else answer(response, tours.bodyOf(url.searchParams.get('locale') ?? ''));
      return;
    }
    if (
      url.pathname === HOURLY_PACKAGES_PATH &&
      (hourlyPackagesMode !== undefined || upstream === undefined)
    ) {
      const packages: StubApiMode = hourlyPackagesMode ?? {
        kind: 'answer',
        body: NO_HOURLY_PACKAGES,
      };
      if (packages.kind === 'hang') hold(response);
      else answer(response, packages.body);
      return;
    }
    if (
      url.pathname.startsWith(INFO_PAGE_PATH_PREFIX) &&
      (infoPageMode !== undefined || upstream === undefined)
    ) {
      const pages: StubInfoPageMode = infoPageMode ?? { kind: 'answer', bodyOf: shortInfoPage };
      answerDetail(response, pages, INFO_PAGE_PATH_PREFIX, url);
      return;
    }
    if (url.pathname === FAQ_PATH && (faqMode !== undefined || upstream === undefined)) {
      const faq: StubFaqMode = faqMode ?? { kind: 'answer', bodyOf: shortFaq };
      if (faq.kind === 'hang') {
        hold(response);
        return;
      }
      const body = faq.bodyOf(url.searchParams.get('locale') ?? '');
      if (body === null) response.writeHead(404).end();
      else answer(response, body);
      return;
    }
    if (
      url.pathname === VEHICLE_TYPES_PATH &&
      (vehicleTypesMode !== undefined || upstream === undefined)
    ) {
      const cars: StubVehicleTypesMode = vehicleTypesMode ?? {
        kind: 'answer',
        bodyOf: bareVehicleTypes,
      };
      if (cars.kind === 'hang') hold(response);
      else if (cars.kind === 'fail') response.writeHead(500).end();
      else answer(response, cars.bodyOf(url.searchParams.get('locale') ?? ''));
      return;
    }
    if (url.pathname === DRIVERS_PATH && (driversMode !== undefined || upstream === undefined)) {
      const drivers: StubDriversMode = driversMode ?? { kind: 'answer', bodyOf: noDrivers };
      if (drivers.kind === 'hang') hold(response);
      else if (drivers.kind === 'fail') response.writeHead(500).end();
      else answer(response, drivers.bodyOf(url.searchParams.get('locale') ?? ''));
      return;
    }
    const photoKey = DRIVER_PHOTO_PATH.exec(url.pathname)?.[1];
    if (
      photoKey !== undefined &&
      driversMode?.kind === 'answer' &&
      !JSON.stringify(driversMode.bodyOf('en')).includes(photoKey)
    ) {
      response.writeHead(404).end();
      return;
    }
    if (upstream !== undefined && request.method === 'GET') {
      void forward(upstream, `${url.pathname}${url.search}`, response);
      return;
    }
    response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(port, resolve));

  return {
    setMode(next) {
      mode = next;
    },
    setRouteListMode(next) {
      routeListMode = next;
    },
    setRouteMode(next) {
      routeMode = next;
    },
    setTourListMode(next) {
      tourListMode = next;
    },
    setTourMode(next) {
      tourMode = next;
    },
    setHourlyPackagesMode(next) {
      hourlyPackagesMode = next;
    },
    setInfoPageMode(next) {
      infoPageMode = next;
    },
    setFaqMode(next) {
      faqMode = next;
    },
    setVehicleTypesMode(next) {
      vehicleTypesMode = next;
    },
    setDriversMode(next) {
      driversMode = next;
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

function webEnv(ports: StubPorts = DEFAULT_PORTS): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: '1',
    API_URL: `http://localhost:${ports.api}`,
    SITE_URL: `http://localhost:${ports.web}`,
    REVALIDATE_SECRET: STUB_REVALIDATE_SECRET,
    PORT: String(ports.web),
    HOSTNAME: 'localhost',
  };
}

/**
 * The lock and the mark of the build of this run of Playwright, outside `.next`, which `next build` rewrites. Every
 * worker of a run is a child of the same runner, so the pid of its parent names the run.
 */
function buildFilesOf(webDir: string): { lock: string; done: string } {
  const folder = createHash('sha256').update(webDir).digest('hex').slice(0, 12);
  const name = `ao-stub-web-${folder}-${process.ppid}`;
  return { lock: join(tmpdir(), `${name}.lock`), done: join(tmpdir(), `${name}.done`) };
}

/** Takes the lock of the build: a folder, which only one process can create. */
function tryLock(lock: string): boolean {
  try {
    mkdirSync(lock);
    return true;
  } catch {
    return false;
  }
}

/**
 * Builds the web in `webDir` with `next build`, which keeps the `.next/dev` of the running dev server, then copies
 * `.next/static` and `public` next to the standalone server, as the Dockerfile does: the standalone output leaves them
 * out, and without them the page has no CSS. Once per run: a worker that finds the build of the run done, or under
 * way in another worker, waits for it rather than building again in the same folder.
 */
export async function buildWeb(webDir: string): Promise<void> {
  const { lock, done } = buildFilesOf(webDir);
  for (;;) {
    if (existsSync(done)) return;
    if (tryLock(lock)) break;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  try {
    if (existsSync(done)) return;
    const next = join(webDir, 'node_modules', 'next', 'dist', 'bin', 'next');
    await run(process.execPath, [next, 'build'], webDir, { ...webEnv(), NODE_ENV: 'production' });
    const standalone = join(webDir, '.next', 'standalone', 'apps', 'web');
    cpSync(join(webDir, '.next', 'static'), join(standalone, '.next', 'static'), {
      recursive: true,
    });
    if (existsSync(join(webDir, 'public'))) {
      cpSync(join(webDir, 'public'), join(standalone, 'public'), { recursive: true });
    }
    writeFileSync(done, '');
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

/**
 * Starts the standalone server of the build on its port, and resolves once it answers. `extraEnv` adds variables the
 * server reads at request time, such as `SITE_INDEXING: 'true'` for a test of an indexed host (Epic PCAR-52, AC14).
 */
export async function startWeb(
  webDir: string,
  ports: StubPorts = DEFAULT_PORTS,
  extraEnv: Readonly<Record<string, string>> = {},
): Promise<ChildProcess> {
  const url = `http://localhost:${ports.web}`;
  const server = join(webDir, '.next', 'standalone', 'apps', 'web', 'server.js');
  const child = spawn(process.execPath, [server], {
    cwd: webDir,
    env: { ...webEnv(ports), ...extraEnv, NODE_ENV: 'production' },
    stdio: 'ignore',
  });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      await fetch(`${url}/robots.txt`);
      return child;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  child.kill();
  throw new Error(`the standalone web did not answer on ${url}`);
}
