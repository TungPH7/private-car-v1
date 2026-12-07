// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// connection() needs the request scope of a Next server: here every call is a request.
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));

// robots.txt of the web (SEO section of the SPEC of PCAR-8, "Chung cho mọi trang của web"; AC33, AC34): the indexing
// flag of the environment, SITE_INDEXING, is on only when it is exactly "true" (NFR15). The env object of t3-env reads
// process.env when the server loads it, so each test loads the modules again.

beforeEach(() => {
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function robotsWith(siteIndexing: string | undefined) {
  vi.stubEnv('SITE_INDEXING', siteIndexing);
  const { default: robots } = await import('~/app/robots');
  return robots();
}

describe('robots.txt with the indexing flag on', () => {
  test('AC33 has one group for every crawler that may crawl every path, and the absolute URL of the sitemap', async () => {
    expect(await robotsWith('true')).toEqual({
      rules: { userAgent: '*', allow: '/' },
      sitemap: 'https://site.example.test/sitemap.xml',
    });
  });
});

describe('robots.txt with the indexing flag off', () => {
  test('AC34 blocks every crawler when SITE_INDEXING is not set, the default of every host until the launch', async () => {
    expect(await robotsWith(undefined)).toEqual({ rules: { userAgent: '*', disallow: '/' } });
  });

  test.each(['false', 'TRUE', '1', 'yes'])(
    'AC34 blocks every crawler when SITE_INDEXING is %s, any value but "true"',
    async (value) => {
      expect(await robotsWith(value)).toEqual({ rules: { userAgent: '*', disallow: '/' } });
    },
  );
});
