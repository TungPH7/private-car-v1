import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken } from './support/access-token';

// AC37 of PCAR-52, the part of PCAR-86: DELETE /api/v1/admin/places/{placeId} refuses a place that is the origin, the
// destination or a stop of a route, with 409 PLACE_IN_USE and the routes that use it, and changes nothing; a place no
// route uses is deleted, 204. AC17 of PCAR-104, the part of PCAR-128: a place that is the start place or an itinerary
// item of a tour is refused the same way, and the answer names those tours next to the routes; the list and the place
// give the same tours. Deleting needs place:manage, which only the api started here lets a test sign a token
// for (support/access-token.ts), so every test is tagged @local. The place deleted is one the test adds first, named
// with a mark of its own; the place refused is a place of a route or of a tour the api already has. AdminPlaceIntegrationTest covers the
// same on a real Postgres, with the stops, the image of the place, and a tour saved between the check and the delete. The
// admin screen is the E2E of PCAR-87 and PCAR-129.

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'];
const LIST = '/api/v1/admin/places';
const TOURS = '/api/v1/admin/tours';

type PublicPlace = { id: string };
type PublicRoutes = { routes: { id: string; origin: PublicPlace; destination: PublicPlace }[] };
type RouteRef = { id: string; origin: Record<string, string>; destination: Record<string, string> };
type TourRef = { id: string; names: Record<string, string | null> };
type Place = { usedByRoutes: RouteRef[]; usedByTours: TourRef[] };
type Tour = { id: string; startPlaceId: string; itinerary: { placeId?: string | null }[] };

/** Every tour of the admin, hidden ones included, in the order of the web. */
async function adminTours(request: APIRequestContext, headers: Record<string, string>): Promise<Tour[]> {
  const list = await request.get(TOURS, { headers });
  expect(list.status()).toBe(200);
  const tours: Tour[] = [];
  for (const { id } of ((await list.json()) as { tours: { id: string }[] }).tours) {
    const tour = await request.get(`${TOURS}/${id}`, { headers });
    expect(tour.status()).toBe(200);
    tours.push((await tour.json()) as Tour);
  }
  return tours;
}

const startsAt = (tour: Tour, place: string) => tour.startPlaceId === place;
const passes = (tour: Tour, place: string) => tour.itinerary.some((item) => item.placeId === place);

/** The routes on the web, in English. */
async function publicRoutes(request: APIRequestContext): Promise<PublicRoutes['routes']> {
  const response = await request.get('/api/v1/routes?locale=en');
  expect(response.status()).toBe(200);
  return ((await response.json()) as PublicRoutes).routes;
}

/** The token of an admin with place:manage, signed with the key of the api started here, or a skip. */
function placeManager(...others: string[]): string {
  const admin = adminAccessToken(['place:manage', ...others]);
  test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
  return admin.ok ? admin.token : '';
}

test.describe('the api deletes only a place no route or tour uses', () => {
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

  for (const use of ['the start place', 'an itinerary item'] as const) {
    test(
      `AC17 DELETE of a place that is ${use} of a tour gets 409 PLACE_IN_USE naming its tours, and the place stays`,
      { tag: '@local' },
      async ({ request }) => {
        const headers = { 'X-Access-Token': placeManager('tour:manage') };
        const tours = await adminTours(request, headers);
        const place =
          use === 'the start place'
            ? tours[0]?.startPlaceId
            : tours
                .flatMap((tour) => tour.itinerary.map((item) => item.placeId))
                .find((id) => typeof id === 'string' && !tours.some((tour) => startsAt(tour, id)));
        if (!place) throw new Error(`No place is ${use} of a tour`);
        const using = tours.filter((tour) => startsAt(tour, place) || passes(tour, place)).map((tour) => tour.id);
        const before = await request.get(`${LIST}/${place}`, { headers });
        expect(before.status()).toBe(200);
        const read = (await before.json()) as Place;
        expect(read.usedByTours.map((tour) => tour.id)).toEqual(using);
        const list = (await (await request.get(LIST, { headers })).json()) as { places: { id: string; tourCount: number }[] };
        expect(list.places.find((item) => item.id === place)?.tourCount).toBe(using.length);

        const response = await request.delete(`${LIST}/${place}`, { headers });

        expect(response.status()).toBe(409);
        expect(response.headers()['content-type']).toContain('application/problem+json');
        const body = (await response.json()) as { code: string; routes: RouteRef[]; tours: TourRef[] };
        expect(body.code).toBe('PLACE_IN_USE');
        expect(body.tours).toEqual(read.usedByTours);
        expect(body.routes).toEqual(read.usedByRoutes);
        expect(Object.keys(body.tours[0]?.names ?? {})).toEqual(LOCALES);
        const after = await request.get(`${LIST}/${place}`, { headers });
        expect(after.status()).toBe(200);
        expect(await after.json()).toEqual(read);
      },
    );
  }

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
