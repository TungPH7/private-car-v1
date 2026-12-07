// @vitest-environment node
import { describe, expect, test, vi } from 'vitest';

import sitemap from '~/app/sitemap';

// next-intl's createNavigation imports next/navigation, which Vitest cannot resolve: a faithful stub of getPathname, as
// in alternates.test.ts (localePrefix 'always').
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

// connection() needs the request scope of a Next server: here every call is a request.
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));

/** The six versions of the home page and x-default to /en, keyed by hreflang (SEO section of the SPEC of PCAR-8). */
const HOME_VERSIONS = {
  en: 'https://site.example.test/en',
  vi: 'https://site.example.test/vi',
  ko: 'https://site.example.test/ko',
  'zh-Hans': 'https://site.example.test/zh',
  ja: 'https://site.example.test/ja',
  fr: 'https://site.example.test/fr',
  'x-default': 'https://site.example.test/en',
};

// The sitemap of the web lists only the pages that answer 200 and are indexed, in their six languages (AC33; SEO
// section of the SPEC, "sitemap.xml"): the sample pages of the template are gone (PCAR-13), so the home page is the one
// page left, and each of its six URLs is a <url> of its own.
describe('sitemap', () => {
  test('AC33 lists the home page once in each of the six languages', async () => {
    const entries = await sitemap();

    expect(entries.map((entry) => entry.url)).toEqual([
      'https://site.example.test/en',
      'https://site.example.test/vi',
      'https://site.example.test/ko',
      'https://site.example.test/zh',
      'https://site.example.test/ja',
      'https://site.example.test/fr',
    ]);
  });

  test('AC33 gives every URL the six versions of its page and x-default to /en', async () => {
    const entries = await sitemap();

    for (const entry of entries) expect(entry.alternates?.languages).toEqual(HOME_VERSIONS);
  });

  test('writes no lastmod, changefreq or priority', async () => {
    for (const entry of await sitemap()) {
      expect(Object.keys(entry).sort()).toEqual(['alternates', 'url']);
    }
  });

  test('has no sample page of the template', async () => {
    const urls = (await sitemap()).flatMap((entry) => [
      entry.url,
      ...Object.values(entry.alternates?.languages ?? {}).filter((url) => url !== undefined),
    ]);

    expect(urls.filter((url) => /\/(about|products)\b/.test(url))).toEqual([]);
  });
});
