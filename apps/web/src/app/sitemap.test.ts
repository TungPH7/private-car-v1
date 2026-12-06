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

// The sitemap of the web lists only the pages that answer 200 and are indexed (SEO section of the SPEC of PCAR-8): the
// sample pages of the template are gone (PCAR-13), so the home page is the one page left.
describe('sitemap', () => {
  test('lists the home page with its language versions', async () => {
    const entries = await sitemap();

    expect(entries.map((entry) => entry.url)).toEqual(['https://site.example.test/en']);
    // Keyed by the hreflang of each language, its BCP 47 tag: Simplified Chinese is zh-Hans (SEO section of the SPEC).
    expect(entries[0]?.alternates?.languages).toEqual({
      en: 'https://site.example.test/en',
      vi: 'https://site.example.test/vi',
      ko: 'https://site.example.test/ko',
      'zh-Hans': 'https://site.example.test/zh',
      ja: 'https://site.example.test/ja',
      fr: 'https://site.example.test/fr',
    });
  });

  test('has no sample page of the template', async () => {
    const urls = (await sitemap()).flatMap((entry) => [
      entry.url,
      ...Object.values(entry.alternates?.languages ?? {}).filter((url) => url !== undefined),
    ]);

    expect(urls.filter((url) => /\/(about|products)\b/.test(url))).toEqual([]);
  });
});
