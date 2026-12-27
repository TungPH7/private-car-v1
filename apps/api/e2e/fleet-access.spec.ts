import { expect, test, type APIRequestContext } from '@playwright/test';
import { customerAccessToken } from './support/access-token';

// Epic PCAR-154. AC20, the part of PCAR-178: every admin path of the vehicle types, the drivers, the list of the drivers
// and their photos answers 401 without the admin's access token or with an invalid one, and 403 with a valid token
// without the permission fleet:manage. GET too, since the admin reads the drivers that are off. SecurityConfig declares
// the paths before the Stories add their endpoints, so the tests ask for nothing but the refusal, and stay true when the
// endpoints come.
// The 403 needs a token no environment gives a test: it is tagged @local and runs on the api started here, with a token
// signed by the key of that api (support/access-token.ts). FleetAccessIntegrationTest of the api covers every method of
// every path on a real Postgres, and that nothing changes.

const REQUESTS = [
  ['GET', '/api/v1/admin/vehicle-types'],
  ['GET', '/api/v1/admin/vehicle-types/seat-4'],
  ['PUT', '/api/v1/admin/vehicle-types/seat-4'],
  ['GET', '/api/v1/admin/drivers'],
  ['POST', '/api/v1/admin/drivers'],
  ['GET', '/api/v1/admin/drivers/x'],
  ['PUT', '/api/v1/admin/drivers/x'],
  ['DELETE', '/api/v1/admin/drivers/x'],
  ['PUT', '/api/v1/admin/driver-list'],
  ['POST', '/api/v1/admin/driver-photos'],
  ['GET', '/api/v1/admin/driver-photos/x-small.jpg'],
] as const;

function send(request: APIRequestContext, method: string, path: string, token?: string) {
  return request.fetch(path, {
    method,
    ...(method === 'POST' || method === 'PUT' ? { data: { version: 0 } } : {}),
    ...(token === undefined ? {} : { headers: { 'X-Access-Token': token } }),
  });
}

async function expectRefused(response: Awaited<ReturnType<typeof send>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  expect((await response.json()).code).toBe(code);
}

test.describe('the admin paths of the cars and the drivers are closed', () => {
  for (const [method, path] of REQUESTS) {
    test(`AC20 ${method} ${path} without an access token gets 401`, async ({ request }) => {
      await expectRefused(await send(request, method, path), 401, 'UNAUTHENTICATED');
    });

    test(`AC20 ${method} ${path} with an invalid access token gets 401`, async ({ request }) => {
      await expectRefused(await send(request, method, path, 'not-a-token'), 401, 'UNAUTHENTICATED');
    });

    test(
      `AC20 ${method} ${path} with a valid access token without the permission gets 403`,
      { tag: '@local' },
      async ({ request }) => {
        const customer = customerAccessToken();
        test.skip(!customer.ok, customer.ok ? '' : customer.reason); // reason: no signing key of the local api
        if (!customer.ok) return;

        await expectRefused(await send(request, method, path, customer.token), 403, 'ACCESS_DENIED');
      },
    );
  }
});
