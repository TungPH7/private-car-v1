// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { defaultLocale, isLocale, localeOfPathname, localeSettings, locales } from '~/config/i18n';

// The one list of languages of the web (ADR-0004): route, sitemap, hreflang, og:locale and the language switcher all
// read it. Values from the SEO section of the SPEC of PCAR-8 and USR-HOME01.5 of its design.md.
describe('locales', () => {
  test('are the six URL prefixes, in the order of the language switcher', () => {
    expect(locales).toEqual(['en', 'vi', 'ko', 'zh', 'ja', 'fr']);
  });

  test('default to en', () => {
    expect(defaultLocale).toBe('en');
  });
});

describe('localeSettings', () => {
  test('give the BCP 47 tag of lang and hreflang: Simplified Chinese is zh-Hans, no region anywhere', () => {
    expect(locales.map((locale) => localeSettings[locale].languageTag)).toEqual([
      'en',
      'vi',
      'ko',
      'zh-Hans',
      'ja',
      'fr',
    ]);
  });

  test('give the og:locale of each language', () => {
    expect(locales.map((locale) => localeSettings[locale].ogLocale)).toEqual([
      'en_US',
      'vi_VN',
      'ko_KR',
      'zh_CN',
      'ja_JP',
      'fr_FR',
    ]);
  });

  test('give the name of each language in that language', () => {
    expect(locales.map((locale) => localeSettings[locale].nativeName)).toEqual([
      'English',
      'Tiếng Việt',
      '한국어',
      '简体中文',
      '日本語',
      'Français',
    ]);
  });

  test('keep the names in Unicode NFC', () => {
    for (const locale of locales) {
      const { nativeName } = localeSettings[locale];
      expect(nativeName).toBe(nativeName.normalize('NFC'));
    }
  });
});

describe('isLocale', () => {
  test('accepts the six prefixes', () => {
    expect(locales.every((locale) => isLocale(locale))).toBe(true);
  });

  test('refuses an unsupported prefix, another case or the BCP 47 tag', () => {
    expect(isLocale('de')).toBe(false);
    expect(isLocale('EN')).toBe(false);
    expect(isLocale('zh-Hans')).toBe(false);
  });
});

describe('localeOfPathname', () => {
  test('reads the language of a path from its first segment', () => {
    expect(localeOfPathname('/vi/khong-co')).toBe('vi');
    expect(localeOfPathname('/zh')).toBe('zh');
  });

  test('falls back to en for an unsupported prefix such as /de, or no prefix (AC15)', () => {
    expect(localeOfPathname('/de')).toBe('en');
    expect(localeOfPathname('/')).toBe('en');
    expect(localeOfPathname('')).toBe('en');
  });
});
