import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken, customerAccessToken } from './support/access-token';

// Epic PCAR-104. AC18, the part of PCAR-125: GET /api/v1/admin/tours/{tourId}, POST /api/v1/admin/tours and
// PUT /api/v1/admin/tours/{tourId} answer 401 without the admin's access token or with an invalid one, and 403 with a
// valid token that lacks tour:manage; no tour is added or changed. Each POST or PUT would add a visible tour, or
// rename a tour of the web and make it visible, under a slug of its own. The 403 needs an account without
// tour:manage, which no environment has: its tests are tagged @local and run on the api started here, with a token
// signed by the key of that api (support/access-token.ts); a 403 rather than a 401 shows the api took that token as
// valid. On an environment the tours are read from the tour list of the web; the @local tests also read them as the
// admin does, with a token that has tour:manage, to show that no tour was added and the version of the tour stays.
// AdminTourEditIntegrationTest covers the same on a real Postgres.

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'];
const LIST = '/api/v1/admin/tours';

type PublicTour = {
  id: string;
  slug: string;
  startPlace: { id: string };
  durationMinutes: number;
  prices: { vehicleType: string; vnd: number }[];
};
type PublicTours = { tours: PublicTour[] };
type AdminTours = { tours: { id: string }[] };

/** The tours on the web in English, in their order. */
async function toursOfTheWeb(request: APIRequestContext): Promise<PublicTour[]> {
  const response = await request.get('/api/v1/tours?locale=en');
  expect(response.status()).toBe(200);
  return ((await response.json()) as PublicTours).tours;
}

/** The first tour on the web: a PUT that saved would rename it. */
function targetOf(tours: PublicTour[]): PublicTour {
  const target = tours[0];
  if (target === undefined) throw new Error('No tour on the web');
  return target;
}

/** A body that would add a visible tour published in English under `slug`, or turn `target` into it. */
function tourBody(target: PublicTour, slug: string, version: number) {
  const blank = { status: 'DRAFT', slug: null, name: null, seoTitle: null, seoDescription: null, intro: null };
  const translations = Object.fromEntries(LOCALES.map((locale) => [locale, { ...blank, included: [], excluded: [] }]));
  translations['en'] = { ...translations['en'], status: 'PUBLISHED', slug, name: slug, seoTitle: slug, seoDescription: slug };
  return {
    startPlaceId: target.startPlace.id,
    durationMinutes: target.durationMinutes,
    prices: target.prices,
    isVisible: true,
    coverImageId: null,
    itinerary: [{ kind: 'TEXT', time: '12:00', texts: { en: slug } }],
    translations,
    version,
  };
}

const OPERATIONS = [
  { method: 'GET', shape: `${LIST}/{tourId}`, item: true },
  { method: 'POST', shape: LIST, item: false },
  { method: 'PUT', shape: `${LIST}/{tourId}`, item: true },
] as const;

type Operation = (typeof OPERATIONS)[number];

/**
 * Sends the operation to the target tour, or to the list, with a body that would add or change a tour. `version` is
 * the one the admin reads, when the test can read it, so that a PUT that got through would save.
 */
function send(
  request: APIRequestContext,
  operation: Operation,
  target: PublicTour,
  slug: string,
  token?: string,
  version = 0,
) {
  return request.fetch(operation.item ? `${LIST}/${target.id}` : LIST, {
    method: operation.method,
    ...(operation.method === 'GET' ? {} : { data: tourBody(target, slug, version) }),
    ...(token === undefined ? {} : { headers: { 'X-Access-Token': token } }),
  });
}

async function expectProblem(response: Awaited<ReturnType<typeof send>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  expect((await response.json()).code).toBe(code);
}

/** What the admin reads of the tours: every tour id, and the version of `tourId`. */
async function adminView(request: APIRequestContext, token: string, tourId: string) {
  const headers = { 'X-Access-Token': token };
  const list = await request.get(LIST, { headers });
  expect(list.status()).toBe(200);
  const ids = ((await list.json()) as AdminTours).tours.map((tour) => tour.id);
  const one = await request.get(`${LIST}/${tourId}`, { headers });
  expect(one.status()).toBe(200);
  const { version } = (await one.json()) as { version: number };
  return { ids, version };
}

test.describe('the api reads, adds and saves one tour only for an account with tour:manage', () => {
  for (const operation of OPERATIONS) {
    const { method, shape } = operation;

    test(`AC18 ${method} ${shape} without an access token gets 401 and adds or changes no tour`, async ({
      request,
    }) => {
      const before = await toursOfTheWeb(request);
      const slug = `ac18-${randomUUID()}`;

      await expectProblem(await send(request, operation, targetOf(before), slug), 401, 'UNAUTHENTICATED');

      expect(await toursOfTheWeb(request)).toEqual(before);
    });

    test(`AC18 ${method} ${shape} with an invalid access token gets 401 and adds or changes no tour`, async ({
      request,
    }) => {
      const before = await toursOfTheWeb(request);
      const slug = `ac18-${randomUUID()}`;

      await expectProblem(
        await send(request, operation, targetOf(before), slug, 'not-a-token'),
        401,
        'UNAUTHENTICATED',
      );

      expect(await toursOfTheWeb(request)).toEqual(before);
    });

    test(
      `AC18 ${method} ${shape} with a valid access token without tour:manage gets 403 and adds or changes no tour`,
      { tag: '@local' },
      async ({ request }) => {
        const customer = customerAccessToken();
        const admin = adminAccessToken(['tour:manage']);
        test.skip(!customer.ok || !admin.ok, customer.ok ? '' : customer.reason); // reason: no signing key of the local api
        if (!customer.ok || !admin.ok) return;
        const before = await toursOfTheWeb(request);
        const target = targetOf(before);
        const adminBefore = await adminView(request, admin.token, target.id);
        const slug = `ac18-${randomUUID()}`;

        await expectProblem(
          await send(request, operation, target, slug, customer.token, adminBefore.version),
          403,
          'ACCESS_DENIED',
        );

        expect(await toursOfTheWeb(request)).toEqual(before);
        expect(await adminView(request, admin.token, target.id)).toEqual(adminBefore);
      },
    );
  }
});
