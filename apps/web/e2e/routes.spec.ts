import { expect, test } from '@playwright/test';

// The sample pages, sign-in and demos of the template are gone from the web (PCAR-13): their paths answer a real HTTP
// 404, read from the response the server sends and not only in the browser (SEO section of the SPEC of PCAR-8,
// USR-ERR01). The Lantern Drivers 404 page itself, with its header, footer and link home, is the story of the 404 page.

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

test('AC5 answers 404 to POST /api/revalidate, the open sample route of the template', async ({
  request,
}) => {
  const response = await request.post('/api/revalidate', { maxRedirects: 0 });

  expect(response.status()).toBe(404);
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
