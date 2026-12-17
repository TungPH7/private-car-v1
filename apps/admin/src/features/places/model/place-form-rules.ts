import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import {
  type AdminPlace,
  type AirportPickupInput,
  type ApiFieldError,
  PICKUP_ITEMS,
  type PickupItem,
  type PlaceInput,
  type PlaceTranslationInput,
} from '@/features/places/api/places';

// The rules of the place form (ADM-ROUT04.10–.15; AC35, AC36), framework-free: the values of the form, their checks,
// the body of POST and PUT made from them, and the field errors of a 400 of the api. The api checks the same rules
// (PlaceInputRules of PCAR-82): a name of 1 to 100 characters in each of the 6 languages, a short description of at most
// 300, and for an airport the 3 items of "Đón sân bay" all filled or all empty in each language, each of at most 1,000.
// Lengths count characters (code points) after trimming, as the api and the VARCHAR of Postgres do.

/** The limits of the fields, in characters (NFR of docs/specs/PCAR-52/spec.md). */
export const PLACE_LIMITS = {
  name: 100,
  description: 300,
  pickupItem: 1000,
} as const;

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const PLACE_ERROR = {
  nameRequired: 'nameRequired',
  nameTooLong: 'nameTooLong',
  descriptionTooLong: 'descriptionTooLong',
  pickupIncomplete: 'pickupIncomplete',
  pickupTooLong: 'pickupTooLong',
  /** The image field is wrong: it says why itself (ADM-ROUT04.8, AC41). */
  image: 'image',
  /** A field the form does not show: said in the error summary only. */
  invalid: 'invalid',
} as const;

export type PlaceErrorCode = (typeof PLACE_ERROR)[keyof typeof PLACE_ERROR];

/** The text of one language, every pickup item a string even when the place is no airport. */
export interface PlaceTranslationValues {
  name: string;
  description: string;
  airportPickup: AirportPickupInput;
}

export interface PlaceFormValues {
  isAirport: boolean;
  translations: Record<ContentLocale, PlaceTranslationValues>;
}

/** The name of a field of the form, which is also the `field` of the api for it. */
export type PlaceField =
  | typeof IMAGE_FIELD
  | `translations.${ContentLocale}.name`
  | `translations.${ContentLocale}.description`
  | `translations.${ContentLocale}.airportPickup.${PickupItem}`;

/** The image of the place, the one field of the form outside the tabs of the languages (ADM-ROUT04.8). */
export const IMAGE_FIELD = 'imageId';

export interface PlaceFieldError {
  /** The wrong field, or null for one the form does not show. */
  field: PlaceField | null;
  /** The language of the field, whose tab carries the error mark, or null. */
  locale: ContentLocale | null;
  error: PlaceErrorCode;
}

/** The error of the image field in the summary of the form; the field itself says why. */
export const IMAGE_FIELD_ERROR: PlaceFieldError = {
  field: IMAGE_FIELD,
  locale: null,
  error: PLACE_ERROR.image,
};

function emptyPickup(): AirportPickupInput {
  return { whereDriverWaits: '', howLongWeWait: '', ifFlightIsLate: '' };
}

function byLocale<T>(make: (locale: ContentLocale) => T): Record<ContentLocale, T> {
  const entries = CONTENT_LOCALES.map((locale) => [locale, make(locale)] as const);
  return Object.fromEntries(entries) as Record<ContentLocale, T>;
}

/** The form of a new place (/places/new): no airport, every field empty. */
export function emptyPlaceForm(): PlaceFormValues {
  return {
    isAirport: false,
    translations: byLocale(() => ({ name: '', description: '', airportPickup: emptyPickup() })),
  };
}

/** The form of a saved place, an empty string for each text it has not. */
export function placeFormOf(place: AdminPlace): PlaceFormValues {
  return {
    isAirport: place.isAirport,
    translations: byLocale((locale) => {
      const translation = place.translations[locale];
      return {
        name: translation.name,
        description: translation.description ?? '',
        airportPickup: translation.airportPickup ?? emptyPickup(),
      };
    }),
  };
}

function lengthOf(text: string): number {
  return [...text.trim()].length;
}

function isBlank(text: string): boolean {
  return text.trim() === '';
}

function translationErrors(
  locale: ContentLocale,
  values: PlaceTranslationValues,
  isAirport: boolean,
): PlaceFieldError[] {
  const errors: PlaceFieldError[] = [];
  const add = (field: PlaceField, error: PlaceErrorCode) => errors.push({ field, locale, error });

  if (isBlank(values.name)) add(`translations.${locale}.name`, PLACE_ERROR.nameRequired);
  else if (lengthOf(values.name) > PLACE_LIMITS.name)
    add(`translations.${locale}.name`, PLACE_ERROR.nameTooLong);

  if (lengthOf(values.description) > PLACE_LIMITS.description)
    add(`translations.${locale}.description`, PLACE_ERROR.descriptionTooLong);

  // The text kept in the form of a place that is no longer an airport is not sent, so not checked (ADM-ROUT04.7).
  if (!isAirport) return errors;
  const filled = PICKUP_ITEMS.filter((item) => !isBlank(values.airportPickup[item]));
  for (const item of PICKUP_ITEMS) {
    const field: PlaceField = `translations.${locale}.airportPickup.${item}`;
    const text = values.airportPickup[item];
    if (isBlank(text) && filled.length > 0) add(field, PLACE_ERROR.pickupIncomplete);
    else if (lengthOf(text) > PLACE_LIMITS.pickupItem) add(field, PLACE_ERROR.pickupTooLong);
  }
  return errors;
}

/** What is wrong with the form, language by language in the order of the tabs, then field by field; empty when none. */
export function validatePlaceForm(values: PlaceFormValues): PlaceFieldError[] {
  return CONTENT_LOCALES.flatMap((locale) =>
    translationErrors(locale, values.translations[locale], values.isAirport),
  );
}

function pickupInputOf(pickup: AirportPickupInput): AirportPickupInput | null {
  if (PICKUP_ITEMS.every((item) => isBlank(pickup[item]))) return null;
  return {
    whereDriverWaits: pickup.whereDriverWaits.trim(),
    howLongWeWait: pickup.howLongWeWait.trim(),
    ifFlightIsLate: pickup.ifFlightIsLate.trim(),
  };
}

/**
 * The body of POST and PUT: trimmed texts, null for an empty description or pickup, and no pickup at all for a place
 * that is no airport, whose saved pickup the api then removes in the 6 languages.
 */
export function placeInputOf(values: PlaceFormValues, imageId: string | null): PlaceInput {
  return {
    isAirport: values.isAirport,
    imageId,
    translations: byLocale((locale): PlaceTranslationInput => {
      const translation = values.translations[locale];
      return {
        name: translation.name.trim(),
        description: isBlank(translation.description) ? null : translation.description.trim(),
        airportPickup: values.isAirport ? pickupInputOf(translation.airportPickup) : null,
      };
    }),
  };
}

const FIELD_PATTERN = /^translations\.([a-z]{2})\.(name|description|airportPickup\.([a-zA-Z]+))$/;

function isPickupItem(value: string): value is PickupItem {
  return (PICKUP_ITEMS as readonly string[]).includes(value);
}

function isBlankValue(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && isBlank(value));
}

/**
 * The field errors of a 400 VALIDATION_FAILED, in the terms of the form. An error of the image is one the api no longer
 * has, as one left unsaved for 24 hours (section "Ảnh" of the plan); a field the form does not know is an error of no
 * field.
 */
export function placeFieldErrorsOf(errors: readonly ApiFieldError[]): PlaceFieldError[] {
  return errors.map(({ field, rejectedValue }): PlaceFieldError => {
    if (field === IMAGE_FIELD) return IMAGE_FIELD_ERROR;
    const match = FIELD_PATTERN.exec(field);
    const locale = match?.[1];
    const part = match?.[2];
    const item = match?.[3];
    if (locale === undefined || part === undefined || !isContentLocale(locale))
      return { field: null, locale: null, error: PLACE_ERROR.invalid };
    const blank = isBlankValue(rejectedValue);
    if (part === 'name')
      return {
        field: `translations.${locale}.name`,
        locale,
        error: blank ? PLACE_ERROR.nameRequired : PLACE_ERROR.nameTooLong,
      };
    if (part === 'description')
      return {
        field: `translations.${locale}.description`,
        locale,
        error: PLACE_ERROR.descriptionTooLong,
      };
    if (item !== undefined && isPickupItem(item))
      return {
        field: `translations.${locale}.airportPickup.${item}`,
        locale,
        error: blank ? PLACE_ERROR.pickupIncomplete : PLACE_ERROR.pickupTooLong,
      };
    return { field: null, locale: null, error: PLACE_ERROR.invalid };
  });
}
