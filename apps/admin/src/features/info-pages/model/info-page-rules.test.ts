import { describe, expect, it } from 'vitest';

import { type AdminInfoPage } from '@/features/info-pages/api/info-pages';
import { ABOUT_PAGE, CANCELLATION_PAGE } from '@/testing/api-fixtures';

import {
  changedLocales,
  hasFullText,
  infoPageFieldErrorsOf,
  infoPageFormOf,
  infoPageInputOf,
  type InfoPageFormValues,
  type InfoPagePart,
  validateInfoPage,
} from './info-page-rules';

// The rules of the form of an information page (ADM-INFO02.3–.5; AC19 of PCAR-152), the same as those of the api
// (InfoPageInputRules).

const FULL = { title: 'Terms', seoDescription: 'What we agree to.', body: 'Text.' };
const EMPTY = { title: '', seoDescription: '', body: '' };
/** English filled in, every other language empty. */
const ENGLISH_ONLY: InfoPageFormValues = {
  en: FULL,
  vi: EMPTY,
  ko: EMPTY,
  zh: EMPTY,
  ja: EMPTY,
  fr: EMPTY,
};

/** `ENGLISH_ONLY` with the text of one part of one language changed. */
function withPart(locale: 'en' | 'vi', part: InfoPagePart, text: string): InfoPageFormValues {
  const base = locale === 'en' ? FULL : EMPTY;
  return { ...ENGLISH_ONLY, [locale]: { ...base, [part]: text } };
}

describe('validateInfoPage', () => {
  it('takes a page in English alone, and in every language', () => {
    expect(validateInfoPage(ENGLISH_ONLY)).toEqual([]);
    expect(
      validateInfoPage({ en: FULL, vi: FULL, ko: FULL, zh: FULL, ja: FULL, fr: FULL }),
    ).toEqual([]);
  });

  it.each([
    ['title', 'titleRequired'],
    ['seoDescription', 'descriptionRequired'],
    ['body', 'bodyRequired'],
  ] as const)('AC19 asks for the English %s, spaces being no text', (part, error) => {
    expect(validateInfoPage(withPart('en', part, ' \n '))).toEqual([
      { field: `translations.en.${part}`, locale: 'en', error },
    ]);
  });

  it('AC19 asks for the empty fields of a language that has only one part', () => {
    expect(validateInfoPage(withPart('vi', 'title', 'Điều khoản'))).toEqual([
      { field: 'translations.vi.seoDescription', locale: 'vi', error: 'incomplete' },
      { field: 'translations.vi.body', locale: 'vi', error: 'incomplete' },
    ]);
  });

  it.each([
    ['title', 120, 'titleTooLong'],
    ['seoDescription', 160, 'descriptionTooLong'],
    ['body', 20_000, 'bodyTooLong'],
  ] as const)('takes a %s of %i characters and refuses one more', (part, max, error) => {
    expect(validateInfoPage(withPart('en', part, ` ${'가'.repeat(max)} `))).toEqual([]);
    expect(validateInfoPage(withPart('en', part, '가'.repeat(max + 1)))).toEqual([
      { field: `translations.en.${part}`, locale: 'en', error },
    ]);
  });

  it('counts a character outside the first plane as one, as the api does', () => {
    expect(validateInfoPage(withPart('en', 'title', '🚗'.repeat(120)))).toEqual([]);
  });

  it.each(['http://example.test', '//example.test', 'javascript:alert(1)', 'faq', ''])(
    'AC19 refuses a link to "%s", once whatever their number',
    (target) => {
      const body = `Ask [us](${target}), **or [them](${target})**.`;

      expect(validateInfoPage(withPart('en', 'body', body))).toEqual([
        { field: 'translations.en.body', locale: 'en', error: 'link' },
      ]);
    },
  );

  it('takes the three kinds of links', () => {
    const body = '[a](/faq) [b](https://example.test/a) [c](mailto:hello@example.test)';

    expect(validateInfoPage(withPart('en', 'body', body))).toEqual([]);
  });

  it('lists the errors language by language, then field by field', () => {
    const errors = validateInfoPage({
      ...ENGLISH_ONLY,
      en: EMPTY,
      fr: { ...EMPTY, body: 'Texte.' },
    });

    expect(errors.map(({ field }) => field)).toEqual([
      'translations.en.title',
      'translations.en.seoDescription',
      'translations.en.body',
      'translations.fr.title',
      'translations.fr.seoDescription',
    ]);
  });
});

describe('the values of the form', () => {
  const page = CANCELLATION_PAGE as AdminInfoPage;

  it('opens a page with empty fields for a language that has no text', () => {
    const values = infoPageFormOf(page);

    expect(values.en).toEqual(CANCELLATION_PAGE.translations.en);
    expect(values.ja).toEqual(EMPTY);
  });

  it('sends the six languages trimmed, null for one with no text, with the image and the version', () => {
    const values = { ...infoPageFormOf(page), vi: { ...FULL, title: '  Điều khoản  ' }, fr: EMPTY };

    expect(infoPageInputOf(values, null, 7)).toEqual({
      imageId: null,
      version: 7,
      translations: {
        en: CANCELLATION_PAGE.translations.en,
        vi: { ...FULL, title: 'Điều khoản' },
        ko: CANCELLATION_PAGE.translations.ko,
        zh: null,
        ja: null,
        fr: null,
      },
    });
  });

  it('names the languages that differ from the saved page, in the order of the tabs', () => {
    const saved = infoPageFormOf(page);

    expect(changedLocales(saved, saved)).toEqual([]);
    expect(changedLocales({ ...saved, ja: FULL, vi: FULL }, saved)).toEqual(['vi', 'ja']);
  });

  it('has the full text of a language only with its three parts', () => {
    expect(hasFullText(FULL)).toBe(true);
    expect(hasFullText({ ...FULL, body: ' ' })).toBe(false);
    expect(hasFullText(EMPTY)).toBe(false);
  });
});

describe('infoPageFieldErrorsOf', () => {
  it.each([
    ['translations.en.title', null, 'titleRequired'],
    ['translations.en.seoDescription', null, 'descriptionRequired'],
    ['translations.en.body', null, 'bodyRequired'],
    ['translations.ja.title', null, 'incomplete'],
    ['translations.ja.title', 'a'.repeat(121), 'titleTooLong'],
    ['translations.ja.seoDescription', 'a'.repeat(161), 'descriptionTooLong'],
    // The api gives the number of characters of a body that is too long, and the target of a wrong link.
    ['translations.ja.body', 20_001, 'bodyTooLong'],
    ['translations.ja.body', 'ftp://example.test', 'link'],
  ])('reads the error of %s with %j as %s', (field, rejectedValue, error) => {
    expect(infoPageFieldErrorsOf([{ field, rejectedValue }])).toEqual([
      { field, locale: field.split('.')[1], error },
    ]);
  });

  it('reads the error of the image, and says a field the form does not show in the summary only', () => {
    expect(
      infoPageFieldErrorsOf([
        { field: 'imageId', rejectedValue: ABOUT_PAGE.image.id },
        { field: 'translations.de.title', rejectedValue: null },
        { field: 'translations.vi.slug', rejectedValue: null },
        { field: 'version', rejectedValue: null },
      ]),
    ).toEqual([
      { field: 'imageId', locale: null, error: 'image' },
      { field: null, locale: null, error: 'invalid' },
      { field: null, locale: null, error: 'invalid' },
      { field: null, locale: null, error: 'invalid' },
    ]);
  });
});
