import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken } from './support/access-token';

// AC37 of PCAR-52, the part of PCAR-86: DELETE /api/v1/admin/places/{placeId} refuses a place that is the origin, the
// destination or a stop of a route, with 409 PLACE_IN_USE and the routes that use it, and changes nothing; a place no
// route uses is deleted, 204. Deleting needs place:manage, which only the api started here lets a test sign a token
// for (support/access-token.ts), so both tests are tagged @local. The place deleted is one the test adds first, named
// with a mark of its own; the place refused is a place of a route on the web. AdminPlaceIntegrationTest covers the
// same on a real Postgres, with the stops and the image of the place. The admin screen is the E2E of PCAR-87.

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'];
const LIST = '/api/v1/admin/places';

type PublicPlace = { id: string };
type PublicRoutes = { routes: { id: string; origin: PublicPlace; destination: PublicPlace }[] };
type RouteRef = { id: string; origin: Record<string, string>; destination: Record<string, string> };

/** The routes on the web, in English. */
async function publicRoutes(request: APIRequestContext): Promise<PublicRoutes['routes']> {
  const response = await request.get('/api/v1/routes?locale=en');
  expect(response.status()).toBe(200);
  return ((await response.json()) as PublicRoutes).routes;
}

/** The token of an admin with place:manage, signed with the key of the api started here, or a skip. */
function placeManager(): string {
  const admin = adminAccessToken(['place:manage']);
  test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
  return admin.ok ? admin.token : '';
}

test.describe('the api deletes only a place no route uses', () => {
  test(
    'AC37 DELETE of a place a route uses gets 409 PLACE_IN_USE naming its routes, and the place stays',
    { tag: '@local' },
    async ({ request }) => {
      const headers = { 'X-Access-Token': placeManager() };
      const routes = await publicRoutes(request);
      const place = routes[0]?.origin;
      if (place === undefined) throw new Error('No route on the web');
      const using = routes.filter((route) => route.origin.id === place.id || route.destination.id === place.id);
      const before = await request.get(`${LIST}/${place.id}`, { headers });
      expect(before.status()).toBe(200);

      const response = await request.delete(`${LIST}/${place.id}`, { headers });

      expect(response.status()).toBe(409);
      expect(response.headers()['content-type']).toContain('application/problem+json');
      const body = (await response.json()) as { code: string; routes: RouteRef[] };
      expect(body.code).toBe('PLACE_IN_USE');
      expect(body.routes.map((route) => route.id)).toEqual(expect.arrayContaining(using.map((route) => route.id)));
      expect(Object.keys(body.routes[0]?.origin ?? {})).toEqual(LOCALES);
      const after = await request.get(`${LIST}/${place.id}`, { headers });
      expect(after.status()).toBe(200);
      expect(await after.json()).toEqual(await before.json());
      expect(await publicRoutes(request)).toEqual(routes);
    },
  );

  test('AC37 DELETE of a place no route uses gets 204, and the place is gone', { tag: '@local' }, async ({ request }) => {
    const headers = { 'X-Access-Token': placeManager() };
    const mark = `AC37 ${randomUUID()}`;
    const translations = Object.fromEntries(
      LOCALES.map((locale) => [locale, { name: `${mark} ${locale}`, description: null, airportPickup: null }]),
    );
    const created = await request.post(LIST, { headers, data: { isAirport: false, imageId: null, translations } });
    expect(created.status()).toBe(201);
    const { id } = (await created.json()) as { id: string };

    const response = await request.delete(`${LIST}/${id}`, { headers });

    expect(response.status()).toBe(204);
    expect(await response.text()).toBe('');
    expect((await request.get(`${LIST}/${id}`, { headers })).status()).toBe(404);
    const list = (await (await request.get(LIST, { headers })).json()) as { places: { id: string }[] };
    expect(list.places.map((place) => place.id)).not.toContain(id);
  });
});
