import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import {
  type AdminDriver,
  type DriverInput,
  type DriverText,
  type HomePlace,
} from '@/features/fleet/api/drivers';
import { byLocale, isBlank, lengthOf } from '@/features/info-pages/model/info-page-rules';
import { type ApiFieldError } from '@/features/places/api/places';
import { VIETNAM_TIME_ZONE } from '@/lib/i18n/format-date';

// The rules of the form of a driver (ADM-FLT04; AC15, AC16 and AC22 of PCAR-154), framework-free: the values of the
// form, their checks, the body of POST and PUT made from them, and the field errors of a 400 of the api. The api checks
// the same rules (DriverInputRules and PhoneNumberRule of PCAR-193), and the tests of both read
// e2e/contract/driver-text-examples.json. A hidden driver needs a first name alone, so the rest can be emptied once a
// driver takes the consent back. Lengths count characters (code points) after trimming, as the api does.

/** The most characters of each text. */
export const DRIVER_LIMITS = { firstName: 40, highlight: 140, introduction: 600 } as const;

/** The earliest year a driver can have started in. */
export const FIRST_DRIVING_YEAR = 1960;

/** The language a driver on the web must have both texts in. */
const REQUIRED_LOCALE: ContentLocale = 'en';

export const DRIVER_TEXT_PARTS = ['highlight', 'introduction'] as const;
export type DriverTextPart = (typeof DRIVER_TEXT_PARTS)[number];

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const DRIVER_ERROR = {
  photoRequired: 'photoRequired',
  firstNameRequired: 'firstNameRequired',
  firstNameTooLong: 'firstNameTooLong',
  firstNameDigit: 'firstNameDigit',
  yearRequired: 'yearRequired',
  yearOutOfRange: 'yearOutOfRange',
  homePlaceRequired: 'homePlaceRequired',
  languagesRequired: 'languagesRequired',
  consentRequired: 'consentRequired',
  highlightRequired: 'highlightRequired',
  highlightTooLong: 'highlightTooLong',
  introductionRequired: 'introductionRequired',
  introductionTooLong: 'introductionTooLong',
  phoneNumber: 'phoneNumber',
  /** The photo field refused a file, or the api its photo: the field says why itself. */
  image: 'image',
  /** A field the form cannot send wrong: said in the error summary only. */
  invalid: 'invalid',
} as const;
export type DriverErrorCode = (typeof DRIVER_ERROR)[keyof typeof DRIVER_ERROR];

export const PHOTO_FIELD = 'photoId';

const DETAIL_FIELDS = [
  'firstName',
  'drivingSince',
  'homePlace',
  'languages',
  'hasConsent',
] as const;
export type DriverDetailField = typeof PHOTO_FIELD | (typeof DETAIL_FIELDS)[number];
export type DriverTextField = `translations.${ContentLocale}.${DriverTextPart}`;

/** The name of a field of the form, which is also the `field` of the api for it. */
export type DriverField = DriverDetailField | DriverTextField;

export interface DriverFieldError {
  /** The wrong field, or null for one the form cannot send wrong. */
  field: DriverField | null;
  /** The language of the field, whose tab carries the error mark, or null. */
  locale: ContentLocale | null;
  error: DriverErrorCode;
}

/** The error of a refused photo in the summary of the form; the field itself says why. */
export const PHOTO_REFUSED: DriverFieldError = {
  field: PHOTO_FIELD,
  locale: null,
  error: DRIVER_ERROR.image,
};

/** What the admin types: every text as it is in its field, empty for what the driver does not have. */
export interface DriverFormValues {
  firstName: string;
  drivingSince: string;
  homePlace: HomePlace | '';
  languages: ContentLocale[];
  hasConsent: boolean;
  isVisible: boolean;
  translations: Record<ContentLocale, Record<DriverTextPart, string>>;
}

/** The form of a new driver: empty and hidden. */
export const EMPTY_DRIVER_FORM: DriverFormValues = {
  firstName: '',
  drivingSince: '',
  homePlace: '',
  languages: [],
  hasConsent: false,
  isVisible: false,
  translations: byLocale(() => ({ highlight: '', introduction: '' })),
};

/** The form of a saved driver. */
export function driverFormOf(driver: AdminDriver): DriverFormValues {
  return {
    firstName: driver.firstName,
    drivingSince: driver.drivingSince?.toString() ?? '',
    homePlace: driver.homePlace ?? '',
    languages: driver.languages,
    hasConsent: driver.consentedOn !== null,
    isVisible: driver.isVisible,
    translations: byLocale((locale) => ({
      highlight: driver.translations[locale].highlight ?? '',
      introduction: driver.translations[locale].introduction ?? '',
    })),
  };
}

/** The languages with one more or one less, in the order of the web. */
export function withLanguage(
  languages: readonly ContentLocale[],
  changed: ContentLocale,
  isOn: boolean,
): ContentLocale[] {
  return CONTENT_LOCALES.filter((one) => (one === changed ? isOn : languages.includes(one)));
}

/** Whether anything in the form differs from what is saved. */
export function hasChanges(values: DriverFormValues, saved: DriverFormValues): boolean {
  return (
    (['firstName', 'drivingSince', 'homePlace', 'hasConsent', 'isVisible'] as const).some(
      (field) => values[field] !== saved[field],
    ) ||
    CONTENT_LOCALES.some(
      (locale) =>
        values.languages.includes(locale) !== saved.languages.includes(locale) ||
        DRIVER_TEXT_PARTS.some(
          (part) => values.translations[locale][part] !== saved.translations[locale][part],
        ),
    )
  );
}

/** Whether a language has both its highlight and its introduction. */
export function hasFullIntroduction(text: DriverText): boolean {
  return DRIVER_TEXT_PARTS.every((part) => !isBlank(text[part] ?? ''));
}

/** A text of one line: a line break or a tab pasted into it becomes a space, as the api refuses them. */
export function oneLine(text: string): string {
  return text.replace(/\p{Cc}+/gu, ' ');
}

/** A text of several lines, without the characters nobody can type, such as NUL, which the api refuses. */
export function textOnly(text: string): string {
  return text.replace(/[^\P{Cc}\t\n\r]/gu, '');
}

/**
 * A row of 9 digits or more, long enough for a phone number; "2012 đến 2024" is two rows of four. What does not end the
 * row: spaces of every kind, tabs, dashes of every kind, dots, round brackets, plus signs and characters nobody sees. A
 * line break ends it, so a year per line is fine.
 */
const PHONE_NUMBER = /\p{Nd}(?:[\t\p{Zs}\p{Pd}\p{Cf}.()+\u2212]*\p{Nd}){8}/u;

/** Whether a text has a phone number, also in digits of another width, such as ０９０ (NFR8). */
export function hasPhoneNumber(text: string): boolean {
  return PHONE_NUMBER.test(text.normalize('NFKC'));
}

/** What is wrong with a first name, or null. */
export function firstNameErrorOf(text: string): DriverErrorCode | null {
  const name = text.trim();
  if (name === '') return DRIVER_ERROR.firstNameRequired;
  // Its field holds one line, so this is no text of the form.
  if (/\p{Cc}/u.test(name)) return DRIVER_ERROR.invalid;
  if (lengthOf(name) > DRIVER_LIMITS.firstName) return DRIVER_ERROR.firstNameTooLong;
  return /\p{Nd}/u.test(name.normalize('NFKC')) ? DRIVER_ERROR.firstNameDigit : null;
}

/** The latest year a driver can have started in: the one before the year it is in Vietnam. */
export function lastDrivingYear(now = new Date()): number {
  const year = new Intl.DateTimeFormat('en', { timeZone: VIETNAM_TIME_ZONE, year: 'numeric' });
  return Number(year.format(now)) - 1;
}

const REQUIRED_TEXT: Record<DriverTextPart, DriverErrorCode> = {
  highlight: DRIVER_ERROR.highlightRequired,
  introduction: DRIVER_ERROR.introductionRequired,
};

const TEXT_TOO_LONG: Record<DriverTextPart, DriverErrorCode> = {
  highlight: DRIVER_ERROR.highlightTooLong,
  introduction: DRIVER_ERROR.introductionTooLong,
};

function yearErrorOf(text: string, isVisible: boolean, lastYear: number): DriverErrorCode | null {
  const typed = text.trim();
  if (typed === '') return isVisible ? DRIVER_ERROR.yearRequired : null;
  const year = /^[0-9]{4}$/.test(typed) ? Number(typed) : null;
  return year !== null && year >= FIRST_DRIVING_YEAR && year <= lastYear
    ? null
    : DRIVER_ERROR.yearOutOfRange;
}

function textErrorOf(
  part: DriverTextPart,
  text: string,
  isRequired: boolean,
): DriverErrorCode | null {
  if (isBlank(text)) return isRequired ? REQUIRED_TEXT[part] : null;
  if (lengthOf(text) > DRIVER_LIMITS[part]) return TEXT_TOO_LONG[part];
  return hasPhoneNumber(text) ? DRIVER_ERROR.phoneNumber : null;
}

interface DriverCheckContext {
  /** The driver has a photo, saved or just uploaded. */
  hasPhoto: boolean;
  /** The latest first year of driving, of lastDrivingYear. */
  lastYear: number;
}

/**
 * What is wrong with the form, in the order of its fields; empty when nothing is. A driver to be shown needs every
 * condition of the web (AC15): each one that is missing is an error of its own field.
 */
export function validateDriver(
  values: DriverFormValues,
  { hasPhoto, lastYear }: DriverCheckContext,
): DriverFieldError[] {
  const { isVisible } = values;
  const neededToShow = (isThere: boolean, error: DriverErrorCode) =>
    isVisible && !isThere ? error : null;

  const details: [DriverDetailField, DriverErrorCode | null][] = [
    [PHOTO_FIELD, neededToShow(hasPhoto, DRIVER_ERROR.photoRequired)],
    ['firstName', firstNameErrorOf(values.firstName)],
    ['drivingSince', yearErrorOf(values.drivingSince, isVisible, lastYear)],
    ['homePlace', neededToShow(values.homePlace !== '', DRIVER_ERROR.homePlaceRequired)],
    ['languages', neededToShow(values.languages.length > 0, DRIVER_ERROR.languagesRequired)],
    ['hasConsent', neededToShow(values.hasConsent, DRIVER_ERROR.consentRequired)],
  ];
  return [
    ...details.flatMap(([field, error]): DriverFieldError[] =>
      error === null ? [] : [{ field, locale: null, error }],
    ),
    ...CONTENT_LOCALES.flatMap((locale) =>
      DRIVER_TEXT_PARTS.flatMap((part): DriverFieldError[] => {
        const isRequired = isVisible && locale === REQUIRED_LOCALE;
        const error = textErrorOf(part, values.translations[locale][part], isRequired);
        return error === null ? [] : [{ field: `translations.${locale}.${part}`, locale, error }];
      }),
    ),
  ];
}

/** The body of POST and PUT, from values that passed their checks: null for whatever is empty, never left out. */
export function driverInputOf(values: DriverFormValues, photoId: string | null): DriverInput {
  const drivingSince = values.drivingSince.trim();
  return {
    firstName: values.firstName.trim(),
    photoId,
    drivingSince: drivingSince === '' ? null : Number(drivingSince),
    homePlace: values.homePlace === '' ? null : values.homePlace,
    languages: values.languages,
    hasConsent: values.hasConsent,
    isVisible: values.isVisible,
    translations: byLocale((locale) => ({
      highlight: values.translations[locale].highlight.trim() || null,
      introduction: values.translations[locale].introduction.trim() || null,
    })),
  };
}

/**
 * What each field says of a value the api refused after it passed here. The api does not send back a text about a driver
 * (NFR10), so a text says what the two apps could still differ on: its digits.
 */
const REFUSED: Record<(typeof DETAIL_FIELDS)[number], DriverErrorCode> = {
  firstName: DRIVER_ERROR.firstNameDigit,
  drivingSince: DRIVER_ERROR.yearOutOfRange,
  homePlace: DRIVER_ERROR.homePlaceRequired,
  languages: DRIVER_ERROR.languagesRequired,
  hasConsent: DRIVER_ERROR.consentRequired,
};

const TEXT_FIELD = /^translations\.([a-z]{2})\.(highlight|introduction)$/;

/** The field errors of a 400 VALIDATION_FAILED, in the terms of the form. */
export function driverFieldErrorsOf(errors: readonly ApiFieldError[]): DriverFieldError[] {
  return errors.map(({ field }): DriverFieldError => {
    if (field === PHOTO_FIELD) return PHOTO_REFUSED;
    const detail = DETAIL_FIELDS.find((candidate) => candidate === field);
    if (detail !== undefined) return { field: detail, locale: null, error: REFUSED[detail] };
    const [, locale, partName] = TEXT_FIELD.exec(field) ?? [];
    const part = DRIVER_TEXT_PARTS.find((candidate) => candidate === partName);
    if (locale === undefined || part === undefined || !isContentLocale(locale))
      return { field: null, locale: null, error: DRIVER_ERROR.invalid };
    return { field: `translations.${locale}.${part}`, locale, error: DRIVER_ERROR.phoneNumber };
  });
}
