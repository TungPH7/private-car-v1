import { expect, test } from '@playwright/test';

// PCAR-153: the sample modules of the template are gone, and SecurityConfig refuses a path it does not declare. The
// tests read only, so they also run on Development and Staging.

for (const path of ['/api/v1/orders', '/api/v1/customers', '/api/products', '/api/nothing-here']) {
  test(`PCAR-153 GET ${path} is refused without a token`, async ({ request }) => {
    const response = await request.get(path);

    expect(response.status()).toBe(401);
    expect(await response.json()).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
  });
}

for (const path of [
  '/api/v1/site-settings',
  '/api/v1/holiday-themes',
  '/api/v1/routes?locale=en',
  '/api/v1/tours?locale=en',
  '/api/v1/hourly-packages',
  '/robots.txt',
]) {
  test(`PCAR-153 GET ${path} stays open without a token`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(200);
  });
}
