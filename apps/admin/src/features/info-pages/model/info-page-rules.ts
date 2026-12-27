import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import {
  type AdminInfoPage,
  type InfoPageTranslation,
  type UpdateInfoPageInput,
} from '@/features/info-pages/api/info-pages';
import { type ApiFieldError } from '@/features/places/api/places';

import { readMarkdown } from './parse-markdown';

// The rules of the form of an information page (ADM-INFO02.3–.5; AC19 of PCAR-152), framework-free: the values of the
// form, their checks, the body of PUT made from them, and the field errors of a 400 of the api. The api checks the same
// rules (InfoPageInputRules of PCAR-169): the title, the description and the text in English; in another language all
// three or none; and in a text only links to a path of the web, https:// or mailto:. Lengths count characters (code
// points) after trimming, as the api and the VARCHAR of Postgres do.

/** The limits of the fields, in characters (Database Changes of docs/specs/PCAR-152/plan.md). */
export const INFO_PAGE_LIMITS = { title: 120, seoDescription: 160, body: 20_000 } as const;

/** The language every page must have. */
const REQUIRED_LOCALE: ContentLocale = 'en';

export const INFO_PAGE_PARTS = ['title', 'seoDescription', 'body'] as const;
export type InfoPagePart = (typeof INFO_PAGE_PARTS)[number];

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const INFO_PAGE_ERROR = {
  titleRequired: 'titleRequired',
  descriptionRequired: 'descriptionRequired',
  bodyRequired: 'bodyRequired',
  /** A language with only one or two of its three fields. */
  incomplete: 'incomplete',
  titleTooLong: 'titleTooLong',
  descriptionTooLong: 'descriptionTooLong',
  bodyTooLong: 'bodyTooLong',
  link: 'link',
  /** The image field is wrong: it says why itself. */
  image: 'image',
  /** A field the form does not show: said in the error summary only. */
  invalid: 'invalid',
} as const;
export type InfoPageErrorCode = (typeof INFO_PAGE_ERROR)[keyof typeof INFO_PAGE_ERROR];

/** The image of the page About us, the one field outside the tabs of the languages (ADM-INFO02.8). */
export const IMAGE_FIELD = 'imageId';

/** The name of a field of the form, which is also the `field` of the api for it. */
export type InfoPageTextField = `translations.${ContentLocale}.${InfoPagePart}`;
export type InfoPageField = typeof IMAGE_FIELD | InfoPageTextField;

export interface InfoPageFieldError {
  /** The wrong field, or null for one the form does not show. */
  field: InfoPageField | null;
  /** The language of the field, whose tab carries the error mark, or null. */
  locale: ContentLocale | null;
  error: InfoPageErrorCode;
}

/** The error of the image field in the summary of the form; the field itself says why. */
export const IMAGE_FIELD_ERROR: InfoPageFieldError = {
  field: IMAGE_FIELD,
  locale: null,
  error: INFO_PAGE_ERROR.image,
};

/** The three texts of each language, empty strings for one that has none. */
export type InfoPageFormValues = Record<ContentLocale, InfoPageTranslation>;

const REQUIRED: Record<InfoPagePart, InfoPageErrorCode> = {
  title: INFO_PAGE_ERROR.titleRequired,
  seoDescription: INFO_PAGE_ERROR.descriptionRequired,
  body: INFO_PAGE_ERROR.bodyRequired,
};

const TOO_LONG: Record<InfoPagePart, InfoPageErrorCode> = {
  title: INFO_PAGE_ERROR.titleTooLong,
  seoDescription: INFO_PAGE_ERROR.descriptionTooLong,
  body: INFO_PAGE_ERROR.bodyTooLong,
};

/** A value for each language of the web. */
export function byLocale<T>(make: (locale: ContentLocale) => T): Record<ContentLocale, T> {
  const entries = CONTENT_LOCALES.map((locale) => [locale, make(locale)] as const);
  return Object.fromEntries(entries) as Record<ContentLocale, T>;
}

export function isBlank(text: string): boolean {
  return text.trim() === '';
}

/** The characters of a text, the spaces around it left out. */
export function lengthOf(text: string): number {
  return [...text.trim()].length;
}

/** The form of a saved page. */
export function infoPageFormOf(page: AdminInfoPage): InfoPageFormValues {
  return byLocale(
    (locale) => page.translations[locale] ?? { title: '', seoDescription: '', body: '' },
  );
}

/** Whether a language has its title, its description and its text. */
export function hasFullText(translation: InfoPageTranslation): boolean {
  return INFO_PAGE_PARTS.every((part) => !isBlank(translation[part]));
}

/** The languages whose texts differ from the saved ones, in the order of the tabs. */
export function changedLocales(
  values: InfoPageFormValues,
  saved: InfoPageFormValues,
): ContentLocale[] {
  return CONTENT_LOCALES.filter((locale) =>
    INFO_PAGE_PARTS.some((part) => values[locale][part] !== saved[locale][part]),
  );
}

function errorOfPart(
  locale: ContentLocale,
  part: InfoPagePart,
  translation: InfoPageTranslation,
): InfoPageErrorCode | null {
  const text = translation[part];
  if (isBlank(text)) {
    if (locale === REQUIRED_LOCALE) return REQUIRED[part];
    return INFO_PAGE_PARTS.every((other) => isBlank(translation[other]))
      ? null
      : INFO_PAGE_ERROR.incomplete;
  }
  if (lengthOf(text) > INFO_PAGE_LIMITS[part]) return TOO_LONG[part];
  if (part === 'body' && readMarkdown(text).links.some((link) => !link.accepted))
    return INFO_PAGE_ERROR.link;
  return null;
}

/** What is wrong with the form, language by language in the order of the tabs, then field by field; empty when none. */
export function validateInfoPage(values: InfoPageFormValues): InfoPageFieldError[] {
  return CONTENT_LOCALES.flatMap((locale) =>
    INFO_PAGE_PARTS.flatMap((part): InfoPageFieldError[] => {
      const error = errorOfPart(locale, part, values[locale]);
      return error === null ? [] : [{ field: `translations.${locale}.${part}`, locale, error }];
    }),
  );
}

/** The body of PUT: trimmed texts, and null for a language with none, never left out (the api would refuse it). */
export function infoPageInputOf(
  values: InfoPageFormValues,
  imageId: string | null,
  version: number,
): UpdateInfoPageInput {
  return {
    imageId,
    translations: byLocale((locale) => {
      const { title, seoDescription, body } = values[locale];
      if ([title, seoDescription, body].every(isBlank)) return null;
      return { title: title.trim(), seoDescription: seoDescription.trim(), body: body.trim() };
    }),
    version,
  };
}

const FIELD_PATTERN = /^translations\.([a-z]{2})\.(title|seoDescription|body)$/;

/** The error of a field the api refused, told by the value it refused: null for a field left empty. */
function refusedError(
  locale: ContentLocale,
  part: InfoPagePart,
  rejectedValue: unknown,
): InfoPageErrorCode {
  if (rejectedValue === null || rejectedValue === undefined)
    return locale === REQUIRED_LOCALE ? REQUIRED[part] : INFO_PAGE_ERROR.incomplete;
  // Of a text the api gives the target of the first wrong link, or the number of its characters when it is too long.
  if (part === 'body' && typeof rejectedValue === 'string') return INFO_PAGE_ERROR.link;
  return TOO_LONG[part];
}

/**
 * The field errors of a 400 VALIDATION_FAILED, in the terms of the form. An error of the image is one the api no longer
 * has, as one left unsaved for 24 hours; a field the form does not know is an error of no field.
 */
export function infoPageFieldErrorsOf(errors: readonly ApiFieldError[]): InfoPageFieldError[] {
  return errors.map(({ field, rejectedValue }): InfoPageFieldError => {
    if (field === IMAGE_FIELD) return IMAGE_FIELD_ERROR;
    const [, locale, partName] = FIELD_PATTERN.exec(field) ?? [];
    const part = INFO_PAGE_PARTS.find((candidate) => candidate === partName);
    if (locale === undefined || part === undefined || !isContentLocale(locale))
      return { field: null, locale: null, error: INFO_PAGE_ERROR.invalid };
    return {
      field: `translations.${locale}.${part}`,
      locale,
      error: refusedError(locale, part, rejectedValue),
    };
  });
}
