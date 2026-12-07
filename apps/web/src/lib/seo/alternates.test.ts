// @vitest-environment node
import { describe, expect, test, vi } from 'vitest';

import {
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

describe('localizedAlternates', () => {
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
