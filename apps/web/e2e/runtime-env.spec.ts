import { expect } from '@playwright/test';

import { test } from './support/fixtures';

// The public URL of the web is read when the server runs, not written into the build (NFR15 of PCAR-8, ADR-0002): one
// image serves Development, Staging and Production, and each points its canonical, hreflang, robots.txt and sitemap to
// itself, never to Production. The server under test runs with the SITE_URL of the host it answers on, here or on an
// environment, so every URL below starts with the origin of baseURL. Read on the HTML of the response, before any
// script runs (SEO section of the SPEC, Kiểm).

function originOf(baseURL: string | undefined): string {
  if (!baseURL) throw new Error('baseURL is not set');
  return new URL(baseURL).origin;
}

/** The `<head>` of an HTML document, as the server sent it. */
function headOf(html: string): string {
  const end = html.indexOf('</head>');
  expect(end).toBeGreaterThan(-1);
  return html.slice(0, end);
}

test('NFR15 the canonical of /en is the URL of the host that serves it, with no trailing slash', async ({
  request,
  baseURL,
}) => {
  const response = await request.get('/en');
  const head = headOf(await response.text());

  expect(response.status()).toBe(200);
  expect(head).toContain(`<link rel="canonical" href="${originOf(baseURL)}/en"/>`);
});

test('NFR15 the canonical leaves out the query of the request', async ({ request, baseURL }) => {
  const response = await request.get('/en?utm_source=test&gclid=abc');
  const head = headOf(await response.text());

  expect(head).toContain(`<link rel="canonical" href="${originOf(baseURL)}/en"/>`);
  expect(head).not.toMatch(/utm_source|gclid/);
});

test('NFR15 the hreflang links of /en point to the host that serves it', async ({
  request,
  baseURL,
}) => {
  const head = headOf(await (await request.get('/en')).text());
  const hrefs = [...head.matchAll(/<link rel="alternate" hrefLang="[^"]+" href="([^"]+)"/g)].map(
    ([, href]) => href,
  );

  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) expect(href).toMatch(new RegExp(`^${originOf(baseURL)}/`));
});

test('NFR15 the metadata of /en is in the <head> of the response for a browser too, not streamed into <body>', async ({
  request,
}) => {
  const response = await request.get('/en', {
    headers: {
      'user-agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36',
    },
  });
  const head = headOf(await response.text());

  expect(head).toMatch(/<title>[^<]+<\/title>/);
  expect(head).toContain('rel="canonical"');
});

test('NFR15 the sitemap lists the URLs of the host that serves it', async ({
  request,
  baseURL,
}) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc);

  expect(locs.length).toBeGreaterThan(0);
  for (const loc of locs) expect(loc).toMatch(new RegExp(`^${originOf(baseURL)}/`));
});
