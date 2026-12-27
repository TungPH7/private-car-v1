import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import { byLocale, isBlank, lengthOf } from '@/features/info-pages/model/info-page-rules';
import { readMarkdown } from '@/features/info-pages/model/parse-markdown';
import { type ApiFieldError } from '@/features/places/api/places';

import {
  type AdminFaqItem,
  type FaqGroup,
  type FaqItemInput,
  type FaqTranslation,
} from '../api/faq';

// The rules of the dialog of a question (ADM-INFO03.5; AC21 of PCAR-152), framework-free: its values, their checks, the
// body of a save made from them, and the field errors of a 400 of the api. The api checks the same rules (FaqInputRules
// of PCAR-171): a group; the question and the answer in English; in another language both or none; and in an answer only
// links to a path of the web, https:// or mailto:. Lengths count characters (code points) after trimming, as the api and
// the VARCHAR of Postgres do.

/** The questions the FAQ may have, and the characters of their texts (Database Changes of docs/specs/PCAR-152/plan.md). */
export const FAQ_LIMITS = { items: 60, question: 200, answer: 2_000 } as const;

/** The language every question must have. */
const REQUIRED_LOCALE: ContentLocale = 'en';

export const FAQ_PARTS = ['question', 'answer'] as const;
export type FaqPart = (typeof FAQ_PARTS)[number];

/** What is wrong with a field: the dialog turns each into its message, in the language of the admin. */
export const FAQ_ERROR = {
  groupRequired: 'groupRequired',
  questionRequired: 'questionRequired',
  answerRequired: 'answerRequired',
  /** A language with only one of its two fields. */
  incomplete: 'incomplete',
  questionTooLong: 'questionTooLong',
  answerTooLong: 'answerTooLong',
  link: 'link',
  /** A field the dialog does not show. */
  invalid: 'invalid',
} as const;
export type FaqErrorCode = (typeof FAQ_ERROR)[keyof typeof FAQ_ERROR];

/** The select of the group, the one field that may be wrong outside the tabs of the languages. */
export const GROUP_FIELD = 'group';

/** The name of a field of the dialog, which is also the `field` of the api for it. */
export type FaqTextField = `translations.${ContentLocale}.${FaqPart}`;
export type FaqField = typeof GROUP_FIELD | FaqTextField;

export interface FaqFieldError {
  /** The wrong field, or null for one the dialog does not show. */
  field: FaqField | null;
  /** The language of the field, whose tab carries the error mark, or null. */
  locale: ContentLocale | null;
  error: FaqErrorCode;
}

export interface FaqFormValues {
  /** Empty until a group is chosen. */
  group: FaqGroup | '';
  isVisible: boolean;
  /** Both texts of each language, empty strings for one that has none. */
  translations: Record<ContentLocale, FaqTranslation>;
}

const REQUIRED: Record<FaqPart, FaqErrorCode> = {
  question: FAQ_ERROR.questionRequired,
  answer: FAQ_ERROR.answerRequired,
};

const TOO_LONG: Record<FaqPart, FaqErrorCode> = {
  question: FAQ_ERROR.questionTooLong,
  answer: FAQ_ERROR.answerTooLong,
};

/** The dialog of a new question: no group yet, on the web once saved. */
export function emptyFaqForm(): FaqFormValues {
  return {
    group: '',
    isVisible: true,
    translations: byLocale(() => ({ question: '', answer: '' })),
  };
}

export function faqFormOf({ group, isVisible, translations }: AdminFaqItem): FaqFormValues {
  return {
    group,
    isVisible,
    translations: byLocale((locale) => translations[locale] ?? { question: '', answer: '' }),
  };
}

export function sameFaqForm(first: FaqFormValues, second: FaqFormValues): boolean {
  return (
    first.group === second.group &&
    first.isVisible === second.isVisible &&
    CONTENT_LOCALES.every((locale) =>
      FAQ_PARTS.every(
        (part) => first.translations[locale][part] === second.translations[locale][part],
      ),
    )
  );
}

/** The languages with a question and its answer, in the order of the tabs. */
export function completeLocales(
  translations: Record<ContentLocale, FaqTranslation | null>,
): ContentLocale[] {
  return CONTENT_LOCALES.filter((locale) => {
    const translation = translations[locale];
    return translation !== null && FAQ_PARTS.every((part) => !isBlank(translation[part]));
  });
}

function errorOfPart(
  locale: ContentLocale,
  part: FaqPart,
  translation: FaqTranslation,
): FaqErrorCode | null {
  const text = translation[part];
  if (isBlank(text)) {
    if (locale === REQUIRED_LOCALE) return REQUIRED[part];
    return FAQ_PARTS.every((other) => isBlank(translation[other])) ? null : FAQ_ERROR.incomplete;
  }
  if (lengthOf(text) > FAQ_LIMITS[part]) return TOO_LONG[part];
  if (part === 'answer' && readMarkdown(text).links.some((link) => !link.accepted))
    return FAQ_ERROR.link;
  return null;
}

/** What is wrong with the dialog: the group, then language by language in the order of the tabs; empty when none. */
export function validateFaq({ group, translations }: FaqFormValues): FaqFieldError[] {
  const texts = CONTENT_LOCALES.flatMap((locale) =>
    FAQ_PARTS.flatMap((part): FaqFieldError[] => {
      const error = errorOfPart(locale, part, translations[locale]);
      return error === null ? [] : [{ field: `translations.${locale}.${part}`, locale, error }];
    }),
  );
  if (group !== '') return texts;
  return [{ field: GROUP_FIELD, locale: null, error: FAQ_ERROR.groupRequired }, ...texts];
}

/** The body of a save: trimmed texts, and null for a language with none, never left out (the api would refuse it). */
export function faqInputOf({ group, isVisible, translations }: FaqFormValues): FaqItemInput {
  if (group === '') throw new Error('A question with no group is not saved: validateFaq first.');
  return {
    group,
    isVisible,
    translations: byLocale((locale) => {
      const { question, answer } = translations[locale];
      if (isBlank(question) && isBlank(answer)) return null;
      return { question: question.trim(), answer: answer.trim() };
    }),
  };
}

const FIELD_PATTERN = /^translations\.([a-z]{2})\.(question|answer)$/;

/** The error of a text the api refused, told by the value it refused: null for a text left empty. */
function refusedError(locale: ContentLocale, part: FaqPart, rejectedValue: unknown): FaqErrorCode {
  if (rejectedValue === null || rejectedValue === undefined)
    return locale === REQUIRED_LOCALE ? REQUIRED[part] : FAQ_ERROR.incomplete;
  // Of an answer the api gives the target of the first wrong link, or the number of its characters when it is too long.
  if (part === 'answer' && typeof rejectedValue === 'string') return FAQ_ERROR.link;
  return TOO_LONG[part];
}

/** The field errors of a 400 VALIDATION_FAILED, in the terms of the dialog. */
export function faqFieldErrorsOf(errors: readonly ApiFieldError[]): FaqFieldError[] {
  return errors.map(({ field, rejectedValue }): FaqFieldError => {
    if (field === GROUP_FIELD)
      return { field: GROUP_FIELD, locale: null, error: FAQ_ERROR.groupRequired };
    const [, locale, partName] = FIELD_PATTERN.exec(field) ?? [];
    const part = FAQ_PARTS.find((candidate) => candidate === partName);
    if (locale === undefined || part === undefined || !isContentLocale(locale))
      return { field: null, locale: null, error: FAQ_ERROR.invalid };
    return {
      field: `translations.${locale}.${part}`,
      locale,
      error: refusedError(locale, part, rejectedValue),
    };
  });
}
