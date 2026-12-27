import { describe, expect, it } from 'vitest';

import { FAQ_ITEMS } from '@/testing/api-fixtures';

import { type AdminFaqItem } from '../api/faq';
import {
  completeLocales,
  emptyFaqForm,
  FAQ_ERROR,
  FAQ_LIMITS,
  faqFieldErrorsOf,
  faqFormOf,
  type FaqFormValues,
  faqInputOf,
  sameFaqForm,
  validateFaq,
} from './faq-rules';

// The rules of the dialog of a question (ADM-INFO03.5; AC21 of PCAR-152).

const [SAVED] = FAQ_ITEMS.items as unknown as [AdminFaqItem];

/** A right form: English and French, nothing else. */
function form(translations: Partial<FaqFormValues['translations']> = {}): FaqFormValues {
  const empty = emptyFaqForm();
  return {
    group: 'airport',
    isVisible: true,
    translations: {
      ...empty.translations,
      en: { question: 'Do you wait?', answer: 'Yes.' },
      fr: { question: 'Vous attendez ?', answer: 'Oui.' },
      ...translations,
    },
  };
}

describe('the form of a question', () => {
  it('starts with no group, shown on the web, and no text in any language', () => {
    expect(emptyFaqForm()).toMatchObject({ group: '', isVisible: true });
    expect(completeLocales(emptyFaqForm().translations)).toEqual([]);
  });

  it('holds empty texts for a language with none', () => {
    const values = faqFormOf(SAVED);

    expect(values.group).toBe('booking');
    expect(values.translations.en).toEqual(SAVED.translations.en);
    expect(values.translations.ja).toEqual({ question: '', answer: '' });
  });

  it('knows a change of the group, of the switch and of any text', () => {
    const saved = form();

    expect(sameFaqForm(form(), saved)).toBe(true);
    expect(sameFaqForm({ ...saved, group: 'booking' }, saved)).toBe(false);
    expect(sameFaqForm({ ...saved, isVisible: false }, saved)).toBe(false);
    expect(sameFaqForm(form({ ko: { question: '', answer: '네.' } }), saved)).toBe(false);
  });

  it('counts a language as complete with both its texts, in the order of the tabs', () => {
    expect(
      completeLocales({
        ...form().translations,
        vi: { question: 'Có chờ không?', answer: ' ' },
        ko: null,
      }),
    ).toEqual(['en', 'fr']);
  });
});

describe('AC21 the checks of a question', () => {
  it('accepts a question whose other languages are complete or empty', () => {
    expect(validateFaq(form())).toEqual([]);
    expect(validateFaq(form({ ja: { question: '  ', answer: '\n' } }))).toEqual([]);
  });

  it('wants a group, and the question and the answer in English', () => {
    expect(validateFaq(emptyFaqForm())).toEqual([
      { field: 'group', locale: null, error: FAQ_ERROR.groupRequired },
      { field: 'translations.en.question', locale: 'en', error: FAQ_ERROR.questionRequired },
      { field: 'translations.en.answer', locale: 'en', error: FAQ_ERROR.answerRequired },
    ]);
  });

  it.each(['vi', 'ko', 'zh', 'ja', 'fr'] as const)(
    'refuses %s with a question alone, or an answer alone, at the empty field',
    (locale) => {
      expect(validateFaq(form({ [locale]: { question: 'Q', answer: ' ' } }))).toEqual([
        { field: `translations.${locale}.answer`, locale, error: FAQ_ERROR.incomplete },
      ]);
      expect(validateFaq(form({ [locale]: { question: '', answer: 'A' } }))).toEqual([
        { field: `translations.${locale}.question`, locale, error: FAQ_ERROR.incomplete },
      ]);
    },
  );

  it('counts characters after trimming, up to 200 for a question and 2,000 for an answer', () => {
    const full = { question: `${'🚗'.repeat(200)} `, answer: ` ${'a'.repeat(2_000)}` };
    const over = { question: '🚗'.repeat(201), answer: 'a'.repeat(2_001) };

    expect(validateFaq(form({ en: full }))).toEqual([]);
    expect(validateFaq(form({ en: over })).map(({ error }) => error)).toEqual([
      FAQ_ERROR.questionTooLong,
      FAQ_ERROR.answerTooLong,
    ]);
    expect(FAQ_LIMITS.items).toBe(60);
  });

  it('refuses a link of an answer that goes nowhere the web allows, and leaves a question alone', () => {
    const link = '[x](javascript:alert(1))';

    expect(validateFaq(form({ en: { question: link, answer: `See ${link}.` } }))).toEqual([
      { field: 'translations.en.answer', locale: 'en', error: FAQ_ERROR.link },
    ]);
    expect(
      validateFaq(
        form({
          en: { question: 'Q', answer: '[a](/contact) [b](https://x.test) [c](mailto:a@b.co)' },
        }),
      ),
    ).toEqual([]);
  });
});

describe('the body of a save', () => {
  it('sends trimmed texts, and null for a language with none', () => {
    const input = faqInputOf({
      ...form({ en: { question: ' Do you wait? ', answer: 'Yes.\n' } }),
      group: 'airport',
    });

    expect(input).toEqual({
      group: 'airport',
      isVisible: true,
      translations: {
        en: { question: 'Do you wait?', answer: 'Yes.' },
        vi: null,
        ko: null,
        zh: null,
        ja: null,
        fr: { question: 'Vous attendez ?', answer: 'Oui.' },
      },
    });
  });

  it('has none without a group', () => {
    expect(() => faqInputOf(emptyFaqForm())).toThrow();
  });
});

describe('the field errors of a 400 of the api', () => {
  it('go to their fields, each told by the value the api refused', () => {
    expect(
      faqFieldErrorsOf([
        { field: 'group', rejectedValue: null },
        { field: 'translations.en.question', rejectedValue: null },
        { field: 'translations.en.answer', rejectedValue: undefined },
        { field: 'translations.vi.answer', rejectedValue: 'javascript:alert' },
        { field: 'translations.ko.question', rejectedValue: 'a long question' },
        { field: 'translations.zh.answer', rejectedValue: 2_001 },
        { field: 'translations.ja.answer', rejectedValue: null },
      ]).map(({ field, error }) => [field, error]),
    ).toEqual([
      ['group', FAQ_ERROR.groupRequired],
      ['translations.en.question', FAQ_ERROR.questionRequired],
      ['translations.en.answer', FAQ_ERROR.answerRequired],
      ['translations.vi.answer', FAQ_ERROR.link],
      ['translations.ko.question', FAQ_ERROR.questionTooLong],
      ['translations.zh.answer', FAQ_ERROR.answerTooLong],
      ['translations.ja.answer', FAQ_ERROR.incomplete],
    ]);
  });

  it('are of no field when the dialog does not know it', () => {
    for (const field of ['version', 'translations.de.answer', 'translations.en'])
      expect(faqFieldErrorsOf([{ field, rejectedValue: null }])).toEqual([
        { field: null, locale: null, error: FAQ_ERROR.invalid },
      ]);
  });
});
