// @vitest-environment node
import { describe, expect, test, vi } from 'vitest';

import {
  hreflangAlternates,
  languageAlternates,
  localizedAlternates,
  localizedPathname,
  localizedPathnames,
  localizedUrl,
} from '~/lib/seo/alternates';

// next-intl `createNavigation` (react-client build) import `next/navigation` KHÔNG resolve được trong
// Vitest (lỗi resolution ESM) → mock `~/i18n/navigation` bằng stub getPathname TRUNG THỰC (localePrefix
// 'always' = `/{locale}{href}`). Unit test ở đây kiểm LOGIC GHÉP của TA (canonical/x-default/absolute);
// hành vi thật của next-intl verify bằng build+curl (hreflang trong HTML + sitemap.xml). Mẫu mock giống
// language-switcher.test (folder 09).
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

describe('localizedPathnames', () => {
  test('maps the hreflang of every language, its BCP 47 tag, to its prefixed path', () => {
    expect(localizedPathnames('/products')).toEqual({
      en: '/en/products',
      vi: '/vi/products',
      ko: '/ko/products',
      'zh-Hans': '/zh/products',
      ja: '/ja/products',
      fr: '/fr/products',
    });
  });

  test('home href → bare locale prefix', () => {
    expect(localizedPathnames('/')).toEqual({
      en: '/en',
      vi: '/vi',
      ko: '/ko',
      'zh-Hans': '/zh',
      ja: '/ja',
      fr: '/fr',
    });
  });
});

describe('languageAlternates', () => {
  test('maps the six languages and x-default, the default language, to the path of the page in each', () => {
    expect(languageAlternates('/')).toEqual({
      en: '/en',
      vi: '/vi',
      ko: '/ko',
      'zh-Hans': '/zh',
      ja: '/ja',
      fr: '/fr',
      'x-default': '/en',
    });
  });
});

// Epic PCAR-52: a page lists in hreflang only the languages in which it answers 200 and is indexed, x-default to /en
// only when /en is one of them, and each version lists itself (SEO section of the SPEC, "hreflang và sitemap theo bản
// dịch có thật").
describe('hreflangAlternates', () => {
  test('keys each version by hreflang, in the order of the languages, whatever the order given', () => {
    expect(
      Object.keys(
        hreflangAlternates({ fr: '/fr/routes/a', zh: '/zh/routes/b', en: '/en/routes/c' }),
      ),
    ).toEqual(['en', 'zh-Hans', 'fr', 'x-default']);
  });

  test('points x-default to the English version when there is one', () => {
    expect(hreflangAlternates({ en: '/en/routes', vi: '/vi/routes' })).toEqual({
      en: '/en/routes',
      vi: '/vi/routes',
      'x-default': '/en/routes',
    });
  });

  test('has no x-default when the page has no English version', () => {
    expect(hreflangAlternates({ vi: '/vi/routes/da-nang-di-hoi-an' })).toEqual({
      vi: '/vi/routes/da-nang-di-hoi-an',
    });
  });

  test('is empty for a page with no version', () => {
    expect(hreflangAlternates({})).toEqual({});
  });
});

describe('localizedAlternates', () => {
  test('AC14 lists in hreflang only the languages given, with x-default to /en', () => {
    expect(localizedAlternates('vi', '/routes', ['en', 'vi', 'ja'])).toEqual({
      canonical: '/vi/routes',
      languages: {
        en: '/en/routes',
        vi: '/vi/routes',
        ja: '/ja/routes',
        'x-default': '/en/routes',
      },
    });
  });

  test('AC14 has no x-default when English is not one of the languages given', () => {
    expect(localizedAlternates('ko', '/routes', ['ko', 'fr'])?.languages).toEqual({
      ko: '/ko/routes',
      fr: '/fr/routes',
    });
  });

  test('canonical = current locale; languages include x-default = default locale', () => {
    expect(localizedAlternates('vi', '/products')).toEqual({
      canonical: '/vi/products',
      languages: {
        en: '/en/products',
        vi: '/vi/products',
        ko: '/ko/products',
        'zh-Hans': '/zh/products',
        ja: '/ja/products',
        fr: '/fr/products',
        'x-default': '/en/products',
      },
    });
  });

  test('invalid locale falls back to defaultLocale for canonical', () => {
    expect(localizedAlternates('xx', '/about')?.canonical).toBe('/en/about');
  });
});

describe('localizedUrl', () => {
  test('absolute URL with locale prefix (uses the SITE_URL of the server)', () => {
    expect(localizedUrl('en', '/products')).toBe('https://site.example.test/en/products');
  });
});

describe('localizedPathname', () => {
  test('the pathname of a page in its language, the canonical that metadataBase makes absolute', () => {
    expect(localizedPathname('zh', '/')).toBe('/zh');
  });

  test('an unsupported language falls back to the default language', () => {
    expect(localizedPathname('de', '/')).toBe('/en');
  });
});
