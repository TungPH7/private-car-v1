import { expect, test } from '@playwright/test';

// AC35, the part of the api: no crawler indexes the host of the api. /robots.txt sits at the root with no version
// (ADR-0006) and disallows everything, and every response carries X-Robots-Tag, an error one included.

const NOINDEX = 'noindex, nofollow';

test.describe('the host of the api blocks crawlers', () => {
  test('AC35 robots.txt of the api disallows every crawler', async ({ request }) => {
    const response = await request.get('/robots.txt');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/plain');
    expect(await response.text()).toBe('User-agent: *\nDisallow: /\n');
  });

  test('AC35 a response of the api carries X-Robots-Tag noindex', async ({ request }) => {
    const response = await request.get('/actuator/health');

    expect(response.status()).toBe(200);
    expect(response.headers()['x-robots-tag']).toBe(NOINDEX);
  });

  test('AC35 an error response of the api carries X-Robots-Tag noindex', async ({ request }) => {
    const response = await request.get('/api/v1/users/me');

    expect(response.status()).toBe(401);
    expect(response.headers()['x-robots-tag']).toBe(NOINDEX);
  });
});
