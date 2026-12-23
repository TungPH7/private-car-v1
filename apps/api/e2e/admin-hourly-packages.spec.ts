import { randomInt } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken, customerAccessToken } from './support/access-token';

// Epic PCAR-104. AC18 and AC19, the part of PCAR-131. GET and PUT /api/v1/admin/hourly-packages answer 401 without the
// admin's access token or with an invalid one, and 403 with a valid token that lacks hourly-hire:manage; a PUT with a
// wrong field, or with a version that is not the saved one, answers 400 or 409. None of them saves anything: each PUT
// sends a package no one else sends, and the test looks for it in the list of the web. It does not compare the whole
// list, since e2e/hourly-packages.spec.ts may save the packages of the same api at the same time.
// The 403 and the refused saves need a token no environment gives a test: they are tagged @local and run on the api
// started here, with a token signed by the key of that api (support/access-token.ts). A save that goes through is
// tested there across the two apps (AC19), and on a real Postgres in AdminHourlyPackageIntegrationTest.

const PATH = '/api/v1/admin/hourly-packages';
const PERMISSION = 'hourly-hire:manage';

type Package = { hours: number; kmLimit: number };

/** A package of 23 hours, whose limit of km tells it from the packages of the other tests. */
function newPackage() {
  return {
    hours: 23,
    kmLimit: randomInt(501, 1000),
    prices: [{ vehicleType: 'seat-4', vnd: 4_321_000, extraHourVnd: 150_000, extraKmVnd: 8_000 }],
  };
}

type NewPackage = ReturnType<typeof newPackage>;

/** Sends `method` with a body that would leave `sent` as the only package, when `version` is the saved one. */
function send(request: APIRequestContext, method: string, sent: NewPackage, token?: string, version = 0) {
  return request.fetch(PATH, {
    method,
    ...(method === 'GET' ? {} : { data: { packages: [sent], version } }),
    ...(token === undefined ? {} : { headers: { 'X-Access-Token': token } }),
  });
}

async function expectProblem(response: Awaited<ReturnType<typeof send>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  const problem = await response.json();
  expect(problem.code).toBe(code);
  return problem;
}

/** The web still has packages, and `sent` is none of them. */
async function expectNotSaved(request: APIRequestContext, sent: Package) {
  const response = await request.get('/api/v1/hourly-packages');
  expect(response.status()).toBe(200);
  const packages = ((await response.json()) as { packages: Package[] }).packages;
  expect(packages.length).toBeGreaterThan(0);
  expect(packages.filter((one) => one.hours === sent.hours && one.kmLimit === sent.kmLimit)).toEqual([]);
}

/** The version of the packages, as the admin reads it. */
async function savedVersion(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(PATH, { headers: { 'X-Access-Token': token } });
  expect(response.status()).toBe(200);
  return ((await response.json()) as { version: number }).version;
}

test.describe('the api reads and saves the hourly packages only for an account with hourly-hire:manage', () => {
  for (const method of ['GET', 'PUT']) {
    test(`AC18 ${method} ${PATH} without an access token gets 401 and saves nothing`, async ({ request }) => {
      const sent = newPackage();

      await expectProblem(await send(request, method, sent), 401, 'UNAUTHENTICATED');

      await expectNotSaved(request, sent);
    });

    test(`AC18 ${method} ${PATH} with an invalid access token gets 401 and saves nothing`, async ({ request }) => {
      const sent = newPackage();

      await expectProblem(await send(request, method, sent, 'not-a-token'), 401, 'UNAUTHENTICATED');

      await expectNotSaved(request, sent);
    });

    test(
      `AC18 ${method} ${PATH} with a valid access token without hourly-hire:manage gets 403 and saves nothing`,
      { tag: '@local' },
      async ({ request }) => {
        const customer = customerAccessToken();
        const admin = adminAccessToken([PERMISSION]);
        test.skip(!customer.ok || !admin.ok, customer.ok ? '' : customer.reason); // reason: no signing key of the local api
        if (!customer.ok || !admin.ok) return;
        const sent = newPackage();
        const version = await savedVersion(request, admin.token);

        await expectProblem(await send(request, method, sent, customer.token, version), 403, 'ACCESS_DENIED');

        await expectNotSaved(request, sent);
      },
    );
  }
});

test.describe('the api refuses a wrong save of the hourly packages', () => {
  const WRONG = [
    { name: '25 hours', field: 'packages[0].hours', change: { hours: 25 } },
    { name: 'a limit of 1001 km', field: 'packages[0].kmLimit', change: { kmLimit: 1001 } },
    {
      name: 'a price of 999 VND',
      field: 'packages[0].prices[0].vnd',
      change: { prices: [{ vehicleType: 'seat-4', vnd: 999, extraHourVnd: null, extraKmVnd: null }] },
    },
    { name: 'no package price', field: 'packages[0].prices', change: { prices: [] } },
    {
      name: 'an extra price without the package price',
      field: 'packages[0].prices[0].vnd',
      change: { prices: [{ vehicleType: 'seat-7', vnd: null, extraHourVnd: 200_000, extraKmVnd: null }] },
    },
  ];

  for (const { name, field, change } of WRONG) {
    test(`AC19 a save with ${name} gets 400 at ${field} and saves nothing`, { tag: '@local' }, async ({ request }) => {
      const admin = adminAccessToken([PERMISSION]);
      test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
      if (!admin.ok) return;
      const sent: NewPackage = { ...newPackage(), ...(change as Partial<NewPackage>) };
      const version = await savedVersion(request, admin.token);

      const problem = await expectProblem(
        await send(request, 'PUT', sent, admin.token, version),
        400,
        'VALIDATION_FAILED',
      );

      expect(problem.errors.map((error: { field: string }) => error.field)).toEqual([field]);
      await expectNotSaved(request, sent);
    });
  }

  test('AC19 a save over a version that is not the saved one gets 409 and saves nothing', { tag: '@local' }, async ({
    request,
  }) => {
    const admin = adminAccessToken([PERMISSION]);
    test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
    if (!admin.ok) return;
    const sent = newPackage();

    // No save ever gave the packages a negative version.
    await expectProblem(await send(request, 'PUT', sent, admin.token, -1), 409, 'OPTIMISTIC_LOCK_CONFLICT');

    await expectNotSaved(request, sent);
  });
});
