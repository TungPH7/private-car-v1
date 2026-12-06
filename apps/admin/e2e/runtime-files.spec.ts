import { expect, test } from '@playwright/test';

// What the admin answers besides its pages (PCAR-29): Caddy in the image, and the dev server the same way
// (vite.config.ts), so these run on this machine and on an environment alike. The CSP and the other security headers
// of NFR13 come from Caddy only, since the dev server needs inline scripts; QA reads them on the environment.

const NOINDEX = 'noindex, nofollow';

test.describe('the admin blocks crawlers', () => {
  test('AC35 robots.txt of the admin disallows every crawler', async ({ request }) => {
    const response = await request.get('/robots.txt');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/plain');
    expect(await response.text()).toBe('User-agent: *\nDisallow: /\n');
  });

  test('AC35 a page of the admin carries X-Robots-Tag noindex', async ({ request }) => {
    const response = await request.get('/login');

    expect(response.status()).toBe(200);
    expect(response.headers()['x-robots-tag']).toBe(NOINDEX);
  });
});

test.describe('the configuration the admin reads at runtime', () => {
  test('AC11 runtime-config.json gives the URL of the web of the same environment', async ({
    request,
  }) => {
    const response = await request.get('/runtime-config.json');

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    const body: unknown = await response.json();
    expect(body).toEqual({ webUrl: expect.stringMatching(/^https?:\/\/[^/]+/) });
  });
});
