// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { textLangOf } from '~/features/info-pages/model/text-lang';

// The language of a text of the admin that is not in the language of the page (AC5, AC9 of Epic PCAR-152).
describe('textLangOf', () => {
  it('AC5 is the language tag of the text on a page in another language', () => {
    expect(textLangOf('en', 'ja')).toBe('en');
    expect(textLangOf('zh', 'en')).toBe('zh-Hans');
  });

  it('is none when the text is in the language of the page', () => {
    expect(textLangOf('ko', 'ko')).toBeUndefined();
  });
});
