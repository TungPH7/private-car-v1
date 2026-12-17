import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken, customerAccessToken } from './support/access-token';

// AC44 of PCAR-52, the part of PCAR-91: GET /api/v1/admin/routes/{routeId}, POST /api/v1/admin/routes and
// PUT /api/v1/admin/routes/{routeId} answer 401 without the admin's access token or with an invalid one, and 403 with a
// valid token that lacks route:manage; no route is added or changed. Each POST or PUT would add a visible route, or
// rename a route of the web and make it visible, under a slug of its own. The 403 needs an account without
// route:manage, which no environment has: its tests are tagged @local and run on the api started here, with a token
// signed by the key of that api (support/access-token.ts); a 403 rather than a 401 shows the api took that token as
// valid. On an environment the routes are read from the route list of the web; the @local tests also read them as the
// admin does, with a token that has route:manage, to show that no route was added and the version of the route stays.
// AdminRouteEditIntegrationTest covers the same on a real Postgres.

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'];
const LIST = '/api/v1/admin/routes';

type PublicRoute = {
  id: string;
  slug: string;
  origin: { id: string };
  destination: { id: string };
  distanceKm: number;
  durationMinutes: number;
  prices: { vehicleType: string; vnd: number }[];
};
type PublicRoutes = { routes: PublicRoute[] };
type AdminRoutes = { routes: { id: string }[] };

/** The routes on the web in English, in their order. */
async function routesOfTheWeb(request: APIRequestContext): Promise<PublicRoute[]> {
  const response = await request.get('/api/v1/routes?locale=en');
  expect(response.status()).toBe(200);
  return ((await response.json()) as PublicRoutes).routes;
}

/** The first route on the web: a PUT that saved would rename it. */
function targetOf(routes: PublicRoute[]): PublicRoute {
  const target = routes[0];
  if (target === undefined) throw new Error('No route on the web');
  return target;
}

/** A body that would add a visible route published in English under `slug`, or turn `target` into it. */
function routeBody(target: PublicRoute, slug: string, version: number) {
  const blank = { status: 'DRAFT', slug: null, name: null, seoTitle: null, seoDescription: null, intro: null };
  const translations = Object.fromEntries(LOCALES.map((locale) => [locale, { ...blank, included: [], excluded: [] }]));
  translations['en'] = { ...translations['en'], status: 'PUBLISHED', slug, name: slug, seoTitle: slug, seoDescription: slug };
  return {
    originPlaceId: target.origin.id,
    destinationPlaceId: target.destination.id,
    distanceKm: target.distanceKm,
    durationMinutes: target.durationMinutes,
    prices: target.prices,
    isVisible: true,
    coverImageId: null,
    stopPlaceIds: [],
    translations,
    version,
  };
}

const OPERATIONS = [
  { method: 'GET', shape: `${LIST}/{routeId}`, item: true },
  { method: 'POST', shape: LIST, item: false },
  { method: 'PUT', shape: `${LIST}/{routeId}`, item: true },
] as const;

type Operation = (typeof OPERATIONS)[number];

/**
 * Sends the operation to the target route, or to the list, with a body that would add or change a route. `version` is
 * the one the admin reads, when the test can read it, so that a PUT that got through would save.
 */
function send(
  request: APIRequestContext,
  operation: Operation,
  target: PublicRoute,
  slug: string,
  token?: string,
  version = 0,
) {
  return request.fetch(operation.item ? `${LIST}/${target.id}` : LIST, {
    method: operation.method,
    ...(operation.method === 'GET' ? {} : { data: routeBody(target, slug, version) }),
    ...(token === undefined ? {} : { headers: { 'X-Access-Token': token } }),
  });
}

async function expectProblem(response: Awaited<ReturnType<typeof send>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  expect((await response.json()).code).toBe(code);
}

/** What the admin reads of the routes: every route id, and the version of `routeId`. */
async function adminView(request: APIRequestContext, token: string, routeId: string) {
  const headers = { 'X-Access-Token': token };
  const list = await request.get(LIST, { headers });
  expect(list.status()).toBe(200);
  const ids = ((await list.json()) as AdminRoutes).routes.map((route) => route.id);
  const one = await request.get(`${LIST}/${routeId}`, { headers });
  expect(one.status()).toBe(200);
  const { version } = (await one.json()) as { version: number };
  return { ids, version };
}

test.describe('the api reads, adds and saves one route only for an account with route:manage', () => {
  for (const operation of OPERATIONS) {
    const { method, shape } = operation;

    test(`AC44 ${method} ${shape} without an access token gets 401 and adds or changes no route`, async ({
      request,
    }) => {
      const before = await routesOfTheWeb(request);
      const slug = `ac44-${randomUUID()}`;

      await expectProblem(await send(request, operation, targetOf(before), slug), 401, 'UNAUTHENTICATED');

      expect(await routesOfTheWeb(request)).toEqual(before);
    });

    test(`AC44 ${method} ${shape} with an invalid access token gets 401 and adds or changes no route`, async ({
      request,
    }) => {
      const before = await routesOfTheWeb(request);
      const slug = `ac44-${randomUUID()}`;

      await expectProblem(
        await send(request, operation, targetOf(before), slug, 'not-a-token'),
        401,
        'UNAUTHENTICATED',
      );

      expect(await routesOfTheWeb(request)).toEqual(before);
    });

    test(
      `AC44 ${method} ${shape} with a valid access token without route:manage gets 403 and adds or changes no route`,
      { tag: '@local' },
      async ({ request }) => {
        const customer = customerAccessToken();
        const admin = adminAccessToken(['route:manage']);
        test.skip(!customer.ok || !admin.ok, customer.ok ? '' : customer.reason); // reason: no signing key of the local api
        if (!customer.ok || !admin.ok) return;
        const before = await routesOfTheWeb(request);
        const target = targetOf(before);
        const adminBefore = await adminView(request, admin.token, target.id);
        const slug = `ac44-${randomUUID()}`;

        await expectProblem(
          await send(request, operation, target, slug, customer.token, adminBefore.version),
          403,
          'ACCESS_DENIED',
        );

        expect(await routesOfTheWeb(request)).toEqual(before);
        expect(await adminView(request, admin.token, target.id)).toEqual(adminBefore);
      },
    );
  }
});
