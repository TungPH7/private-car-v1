import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken, customerAccessToken } from './support/access-token';

// AC44 of PCAR-52, the part of PCAR-81: every method of the places of the admin, GET /api/v1/admin/places and
// GET /api/v1/admin/places/{placeId} included, answers 401 without the admin's access token or with an invalid one, and
// 403 with a valid token that lacks place:manage; no place is added or changed. Each request would add a place named
// with a mark of its own, or rename a place of the routes and make it an airport. The 403 needs an account without
// place:manage, which no environment has: its tests are tagged @local and run on the api started here, with a token
// signed by the key of that api (support/access-token.ts); a 403 rather than a 401 shows the api took that token as
// valid. On an environment the places are read from the route list of the web, which shows the name and the airport
// mark of each place of a route; the @local tests also read the places as the admin does, with a token that has
// place:manage, to show that no place has the mark and that the version of the place stays. AdminPlaceIntegrationTest
// covers the same on a real Postgres.

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);
const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'];
const LIST = '/api/v1/admin/places';

type PublicPlace = { id: string; name: string; nameEn: string; isAirport: boolean };
type PublicRoutes = { routes: { origin: PublicPlace; destination: PublicPlace }[] };
type AdminPlaces = { places: { id: string; names: Record<string, string>; isAirport: boolean }[] };

/** The places of the routes on the web, in English, sorted by id. */
async function placesOfRoutes(request: APIRequestContext): Promise<PublicPlace[]> {
  const response = await request.get('/api/v1/routes?locale=en');
  expect(response.status()).toBe(200);
  const { routes } = (await response.json()) as PublicRoutes;
  const byId = new Map(routes.flatMap((route) => [route.origin, route.destination]).map((place) => [place.id, place]));
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** A place of a route that is not an airport: a request that saved would rename it and make it an airport. */
function targetOf(places: PublicPlace[]): PublicPlace {
  const target = places.find((place) => !place.isAirport);
  if (target === undefined) throw new Error('No route on the web starts or ends at a place that is not an airport');
  return target;
}

/** A body that would add a place named `mark`, or turn the place it is sent to into an airport named `mark`. */
function placeBody(mark: string) {
  const translations = Object.fromEntries(
    LOCALES.map((locale) => [locale, { name: `${mark} ${locale}`, description: null, airportPickup: null }]),
  );
  return { isAirport: true, imageId: null, translations, version: 0 };
}

/** Sends `method` to `path` with a body that would add or change a place. */
function send(request: APIRequestContext, method: string, path: string, mark: string, token?: string) {
  return request.fetch(path, {
    method,
    ...(WITH_BODY.has(method) ? { data: placeBody(mark) } : {}),
    ...(token === undefined ? {} : { headers: { 'X-Access-Token': token } }),
  });
}

async function expectProblem(response: Awaited<ReturnType<typeof send>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  expect((await response.json()).code).toBe(code);
}

/** What the admin reads of the places: no place named with `mark`, and the version of `placeId`. */
async function adminView(request: APIRequestContext, token: string, placeId: string, mark: string) {
  const headers = { 'X-Access-Token': token };
  const list = await request.get(LIST, { headers });
  expect(list.status()).toBe(200);
  const marked = ((await list.json()) as AdminPlaces).places.filter((place) =>
    Object.values(place.names).some((name) => name.startsWith(mark)),
  );
  const one = await request.get(`${LIST}/${placeId}`, { headers });
  expect(one.status()).toBe(200);
  const { version, isAirport } = (await one.json()) as { version: number; isAirport: boolean };
  return { marked, version, isAirport };
}

test.describe('the api lists, adds and saves the places only for an account with place:manage', () => {
  for (const method of METHODS) {
    for (const item of [false, true]) {
      const shape = item ? `${LIST}/{placeId}` : LIST;

      test(`AC44 ${method} ${shape} without an access token gets 401 and adds or changes no place`, async ({
        request,
      }) => {
        const before = await placesOfRoutes(request);
        const target = targetOf(before);
        const mark = `AC44 ${randomUUID()}`;

        const path = item ? `${LIST}/${target.id}` : LIST;

        await expectProblem(await send(request, method, path, mark), 401, 'UNAUTHENTICATED');

        expect(await placesOfRoutes(request)).toEqual(before);
      });

      test(`AC44 ${method} ${shape} with an invalid access token gets 401 and adds or changes no place`, async ({
        request,
      }) => {
        const before = await placesOfRoutes(request);
        const target = targetOf(before);
        const mark = `AC44 ${randomUUID()}`;
        const path = item ? `${LIST}/${target.id}` : LIST;

        await expectProblem(await send(request, method, path, mark, 'not-a-token'), 401, 'UNAUTHENTICATED');

        expect(await placesOfRoutes(request)).toEqual(before);
      });

      test(
        `AC44 ${method} ${shape} with a valid access token without place:manage gets 403 and adds or changes no place`,
        { tag: '@local' },
        async ({ request }) => {
          const customer = customerAccessToken();
          const admin = adminAccessToken(['place:manage']);
          test.skip(!customer.ok || !admin.ok, customer.ok ? '' : customer.reason); // reason: no signing key of the local api
          if (!customer.ok || !admin.ok) return;
          const before = await placesOfRoutes(request);
          const target = targetOf(before);
          const mark = `AC44 ${randomUUID()}`;
          const adminBefore = await adminView(request, admin.token, target.id, mark);

          await expectProblem(
            await send(request, method, item ? `${LIST}/${target.id}` : LIST, mark, customer.token),
            403,
            'ACCESS_DENIED',
          );

          expect(await placesOfRoutes(request)).toEqual(before);
          expect(await adminView(request, admin.token, target.id, mark)).toEqual(adminBefore);
          expect(adminBefore).toMatchObject({ marked: [], isAirport: false });
        },
      );
    }
  }
});
