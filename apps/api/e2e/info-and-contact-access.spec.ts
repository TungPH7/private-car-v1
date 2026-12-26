import { expect, test, type APIRequestContext } from '@playwright/test';
import { customerAccessToken } from './support/access-token';

// Epic PCAR-152. AC30, the part of PCAR-156: every admin path of the information pages, the FAQ, the contact channels
// and the brand answers 401 without the admin's access token or with an invalid one, and 403 with a valid token without
// the permission of the path. GET too, since the admin reads the values of the channels that are off. None of them
// changes the site settings. SecurityConfig declares the paths before the Stories add their endpoints, so the tests ask
// for nothing but the refusal, and stay true when the endpoints come.
// The 403 needs a token no environment gives a test: it is tagged @local and runs on the api started here, with a token
// signed by the key of that api (support/access-token.ts). InfoPageAndSiteSettingsAccessIntegrationTest of the api
// covers every method of every path on a real Postgres.

const REQUESTS = [
  ['GET', '/api/v1/admin/info-pages'],
  ['PUT', '/api/v1/admin/info-pages/terms'],
  ['GET', '/api/v1/admin/faq-items'],
  ['POST', '/api/v1/admin/faq-items'],
  ['GET', '/api/v1/admin/faq-items/x'],
  ['DELETE', '/api/v1/admin/faq-items/x'],
  ['PUT', '/api/v1/admin/faq-list'],
  ['GET', '/api/v1/admin/contact-settings'],
  ['PUT', '/api/v1/admin/contact-settings'],
  ['GET', '/api/v1/admin/brand'],
  ['PUT', '/api/v1/admin/brand'],
] as const;

/** A body that would change the brand and the channels, were it accepted. */
const REFUSED = {
  brandName: 'AC30 refused brand',
  email: 'ac30@lanterndrivers.test',
  address: 'AC30 refused address',
  version: 0,
};

function send(request: APIRequestContext, method: string, path: string, token?: string) {
  return request.fetch(path, {
    method,
    ...(method === 'POST' || method === 'PUT' ? { data: REFUSED } : {}),
    ...(token === undefined ? {} : { headers: { 'X-Access-Token': token } }),
  });
}

async function expectRefused(response: Awaited<ReturnType<typeof send>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  expect((await response.json()).code).toBe(code);
}

/** The settings the web reads hold nothing of the refused body. */
async function expectNotSaved(request: APIRequestContext) {
  const response = await request.get('/api/v1/site-settings');
  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).toContain('"brandName"');
  expect(body.toLowerCase()).not.toContain('ac30');
}

test.describe('the admin paths of the information pages, the contact channels and the brand are closed', () => {
  for (const [method, path] of REQUESTS) {
    test(`AC30 ${method} ${path} without an access token gets 401 and saves nothing`, async ({ request }) => {
      await expectRefused(await send(request, method, path), 401, 'UNAUTHENTICATED');

      await expectNotSaved(request);
    });

    test(`AC30 ${method} ${path} with an invalid access token gets 401 and saves nothing`, async ({ request }) => {
      await expectRefused(await send(request, method, path, 'not-a-token'), 401, 'UNAUTHENTICATED');

      await expectNotSaved(request);
    });

    test(
      `AC30 ${method} ${path} with a valid access token without the permission gets 403 and saves nothing`,
      { tag: '@local' },
      async ({ request }) => {
        const customer = customerAccessToken();
        test.skip(!customer.ok, customer.ok ? '' : customer.reason); // reason: no signing key of the local api
        if (!customer.ok) return;

        await expectRefused(await send(request, method, path, customer.token), 403, 'ACCESS_DENIED');

        await expectNotSaved(request);
      },
    );
  }
});
