import { expect } from '@playwright/test';

import { test } from './support/fixtures';

// The sample pages, sign-in and demos of the template are gone from the web (PCAR-13): their paths answer a real HTTP
// 404, read from the response the server sends and not only in the browser (SEO section of the SPEC of PCAR-8,
// USR-ERR01). The Lantern Drivers 404 page itself, with its header, footer and link home, is the story of the 404 page.
// The open sample route /api/revalidate is gone too (NFR12): the path now holds the webhook of PCAR-35, closed to a
// caller without its secret.

const SAMPLE_PAGES = [
  '/en/products',
  '/en/login',
  '/en/account',
  '/en/caching',
  '/en/error-demo',
  '/en/forbidden',
  '/en/about',
];

for (const path of SAMPLE_PAGES) {
  test(`AC5 answers 404 at ${path}, a sample page of the template`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });

    expect(response.status()).toBe(404);
  });
}

// The sample route of the template revalidated a tag for any POST. /api/revalidate is now the webhook the api calls
// with its secret (PCAR-35, NFR12): a POST without the secret is refused and expires no tag. The web of each environment
// and of this machine has REVALIDATE_SECRET (plan of PCAR-8, Environment Variables), so it refuses with 401, not the
// 503 NOT_CONFIGURED of a web without one.
test('AC5 refuses POST /api/revalidate without the secret, where the sample route of the template revalidated for anyone', async ({
  request,
}) => {
  const response = await request.post('/api/revalidate', {
    data: { tags: ['brand', 'holiday-theme'] },
    maxRedirects: 0,
  });

  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({
    error: { code: 'UNAUTHORIZED', message: expect.any(String) },
  });
});

test('AC5 leaves no sample page of the template in the sitemap', async ({ request }) => {
  const response = await request.get('/sitemap.xml');
  const xml = await response.text();

  expect(response.status()).toBe(200);
  expect(xml).not.toMatch(/\/(about|products)\b/);
});

test('AC5 leaves no link to a sample page of the template on the home page', async ({ page }) => {
  await page.goto('/en');

  const hrefs = await page
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  expect(
    hrefs.filter((href) =>
      /\/(about|products|login|account|caching|error-demo|forbidden)\b/.test(href),
    ),
  ).toEqual([]);
});
