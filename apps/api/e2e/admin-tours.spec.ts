import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken, customerAccessToken } from './support/access-token';

// Epic PCAR-104. AC18, the part of PCAR-122: every method of GET /api/v1/admin/tours and PUT /api/v1/admin/tour-order
// answers 401 without the admin's access token or with an invalid one, and 403 with a valid token that lacks
// tour:manage; the order of the tours stays as it was. The 403 needs an account without tour:manage, which no
// environment has: its tests are tagged @local and run on the api started here, with a token signed by the key of that
// api (support/access-token.ts); a 403 rather than a 401 shows the api took that token as valid. Those tests read the
// order as the admin does, hidden tours included; the others read it from the tour list of the web.
// AdminTourIntegrationTest covers the same on a real Postgres.

const LIST = '/api/v1/admin/tours';
const ORDER = '/api/v1/admin/tour-order';
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

type Tours = { tours: { id: string }[] };

/** The ids of the tours on the web in English or, with the token of an admin, of every tour, in their order. */
async function tourOrder(request: APIRequestContext, adminToken?: string): Promise<string[]> {
  const response =
    adminToken === undefined
      ? await request.get('/api/v1/tours?locale=en')
      : await request.get(LIST, { headers: { 'X-Access-Token': adminToken } });
  expect(response.status()).toBe(200);
  const order = ((await response.json()) as Tours).tours.map((tour) => tour.id);
  // With fewer than two tours, the reverse order would change nothing.
  expect(order.length).toBeGreaterThan(1);
  return order;
}

/** Sends `method` to `path` with the reverse of `order`; with the ids of every tour, a PUT that got through would save. */
function send(request: APIRequestContext, method: string, path: string, order: string[], token?: string) {
  return request.fetch(path, {
    method,
    ...(WITH_BODY.has(method) ? { data: { tourIds: [...order].reverse() } } : {}),
    ...(token === undefined ? {} : { headers: { 'X-Access-Token': token } }),
  });
}

async function expectProblem(response: Awaited<ReturnType<typeof send>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  expect((await response.json()).code).toBe(code);
}

test.describe('the api lists and orders the tours only for an account with tour:manage', () => {
  for (const path of [LIST, ORDER]) {
    for (const method of METHODS) {
      test(`AC18 ${method} ${path} without an access token gets 401 and keeps the order of the tours`, async ({
        request,
      }) => {
        const before = await tourOrder(request);

        await expectProblem(await send(request, method, path, before), 401, 'UNAUTHENTICATED');

        expect(await tourOrder(request)).toEqual(before);
      });

      test(`AC18 ${method} ${path} with an invalid access token gets 401 and keeps the order of the tours`, async ({
        request,
      }) => {
        const before = await tourOrder(request);

        await expectProblem(await send(request, method, path, before, 'not-a-token'), 401, 'UNAUTHENTICATED');

        expect(await tourOrder(request)).toEqual(before);
      });

      test(
        `AC18 ${method} ${path} with a valid access token without tour:manage gets 403 and keeps the order of the tours`,
        { tag: '@local' },
        async ({ request }) => {
          const customer = customerAccessToken();
          test.skip(!customer.ok, customer.ok ? '' : customer.reason); // reason: no signing key of the local api to sign with
          const admin = adminAccessToken(['tour:manage']);
          test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: the same
          if (!customer.ok || !admin.ok) return;
          const before = await tourOrder(request, admin.token);

          await expectProblem(await send(request, method, path, before, customer.token), 403, 'ACCESS_DENIED');

          expect(await tourOrder(request, admin.token)).toEqual(before);
        },
      );
    }
  }
});
