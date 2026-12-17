import { expect, test, type APIRequestContext } from '@playwright/test';
import { customerAccessToken } from './support/access-token';

// AC44 of PCAR-52, the part of PCAR-88: every method of the routes of the admin, GET /api/v1/admin/routes and
// PUT /api/v1/admin/route-order included, answers 401 without the admin's access token or with an invalid one, and 403
// with a valid token that lacks route:manage; the order of the routes stays as it was. The 403 needs an account without
// route:manage, which no environment has: its tests are tagged @local and run on the api started here, with a token
// signed by the key of that api (support/access-token.ts); a 403 rather than a 401 shows the api took that token as
// valid. AdminRouteIntegrationTest covers the same on a real Postgres. The order is read from the route list of the web,
// which e2e/route-order.spec.ts changes for a moment: run that one on its own, as it says.

const PATHS = ['/api/v1/admin/routes', '/api/v1/admin/route-order'];
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

type PublicRoutes = { routes: { id: string }[] };

/** The ids of the routes on the web, in their order. */
async function routeOrder(request: APIRequestContext): Promise<string[]> {
  const response = await request.get('/api/v1/routes?locale=en');
  expect(response.status()).toBe(200);
  return ((await response.json()) as PublicRoutes).routes.map((route) => route.id);
}

/** Sends `method` to `path` with an order that would change the routes, the reverse of `order`. */
function send(request: APIRequestContext, method: string, path: string, order: string[], token?: string) {
  return request.fetch(path, {
    method,
    ...(WITH_BODY.has(method) ? { data: { routeIds: [...order].reverse() } } : {}),
    ...(token === undefined ? {} : { headers: { 'X-Access-Token': token } }),
  });
}

async function expectProblem(response: Awaited<ReturnType<typeof send>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  expect((await response.json()).code).toBe(code);
}

test.describe('the api lists and orders the routes only for an account with route:manage', () => {
  for (const path of PATHS) {
    for (const method of METHODS) {
      test(`AC44 ${method} ${path} without an access token gets 401 and keeps the order of the routes`, async ({
        request,
      }) => {
        const before = await routeOrder(request);

        await expectProblem(await send(request, method, path, before), 401, 'UNAUTHENTICATED');

        expect(await routeOrder(request)).toEqual(before);
      });

      test(`AC44 ${method} ${path} with an invalid access token gets 401 and keeps the order of the routes`, async ({
        request,
      }) => {
        const before = await routeOrder(request);

        await expectProblem(await send(request, method, path, before, 'not-a-token'), 401, 'UNAUTHENTICATED');

        expect(await routeOrder(request)).toEqual(before);
      });

      test(
        `AC44 ${method} ${path} with a valid access token without route:manage gets 403 and keeps the order of the routes`,
        { tag: '@local' },
        async ({ request }) => {
          const customer = customerAccessToken();
          test.skip(!customer.ok, customer.ok ? '' : customer.reason); // reason: no signing key of the local api to sign with
          if (!customer.ok) return;
          const before = await routeOrder(request);

          await expectProblem(await send(request, method, path, before, customer.token), 403, 'ACCESS_DENIED');

          expect(await routeOrder(request)).toEqual(before);
        },
      );
    }
  }
});
