// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// The public URL of the web is the SITE_URL of the server it runs on, read when a page renders (NFR15, ADR-0002): the
// same build serves Development, Staging and Production, each with its own canonical URLs. The env object of t3-env
// reads process.env when the server loads it, so each test loads the modules again.

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('API_URL', 'https://api.example.test');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function loadSiteUrl(siteUrl: string) {
  vi.stubEnv('SITE_URL', siteUrl);
  return import('~/lib/seo/site-url');
}

test('the site URL is the SITE_URL of the server', async () => {
  const { getSiteUrl } = await loadSiteUrl('https://private-car-v1-dev.ao.t2g.io.vn');

  expect(getSiteUrl()).toBe('https://private-car-v1-dev.ao.t2g.io.vn');
});

test('the same code gives another environment its own site URL', async () => {
  const { getSiteUrl } = await loadSiteUrl('https://private-car-v1-staging.ao.t2g.io.vn');

  expect(getSiteUrl()).toBe('https://private-car-v1-staging.ao.t2g.io.vn');
});

test('an absolute URL has no trailing slash on the site URL and one slash before the path', async () => {
  const { absoluteUrl } = await loadSiteUrl('http://localhost:3100/');

  expect(absoluteUrl('/en')).toBe('http://localhost:3100/en');
  expect(absoluteUrl('sitemap.xml')).toBe('http://localhost:3100/sitemap.xml');
});

test('reading the site URL where the server has none, such as during the build, fails loudly', async () => {
  vi.stubEnv('npm_lifecycle_event', 'build');
  const { getSiteUrl } = await loadSiteUrl('');

  expect(() => getSiteUrl()).toThrow(/SITE_URL/);
});
