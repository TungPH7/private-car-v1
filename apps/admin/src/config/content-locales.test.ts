import { describe, expect, it } from 'vitest';

import { CONTENT_LOCALE_NAMES, CONTENT_LOCALES, isContentLocale } from './content-locales';

describe('the languages of the content of the web', () => {
  it('names each of the six languages of the web', () => {
    expect(Object.keys(CONTENT_LOCALE_NAMES)).toEqual([...CONTENT_LOCALES]);
  });

  it('tells a language of the web from another', () => {
    expect(isContentLocale('ko')).toBe(true);
    expect(isContentLocale('de')).toBe(false);
  });
});
