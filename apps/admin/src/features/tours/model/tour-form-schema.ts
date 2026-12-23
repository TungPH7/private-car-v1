import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import { type ApiFieldError } from '@/features/places/api/places';
import { TRANSLATION_STATUS, type VehicleType } from '@/features/routes/api/routes';
import {
  byLocale,
  COVER_IMAGE_FIELD,
  COVER_IMAGE_FIELD_ERROR,
  emptyTranslation,
  hasNoPrice,
  isBlank,
  isBlankValue,
  lengthOf,
  numberOf,
  onePerField,
  priceErrorOf,
  priceErrors,
  type PriceField,
  pricesInputOf,
  priceTextsOf,
  readWholeNumber,
  ROUTE_ERROR,
  ROUTE_LIMITS,
  type RouteTranslationValues,
  type SharedErrorCode,
  translationErrorOf,
  translationErrors,
  type TranslationField,
  translationInputOf,
  translationValuesOf,
} from '@/features/routes/model/route-form-schema';
import {
  type AdminTour,
  ITINERARY_KIND,
  type ItineraryItemInput,
  type ItineraryKind,
  type TourInput,
} from '@/features/tours/api/tours';
import { type Locale } from '@/lib/i18n/config';

// The rules of the tour form (ADM-TRIP02.7–.24; AC16), framework-free: the values of the form, their checks, the body of
// POST and PUT made from them, and the field errors of a 400 of the api. The api checks the same rules (TourInputRules of
// PCAR-125):
// - the departure city and the duration, even of a hidden tour; at least one price for a visible tour;
// - at most 20 lines in the itinerary, each with no time or a time as HH:MM;
// - a place line has its place; a free text line has its text in at least one language, Drafts included, and in every
//   Published language, at most 120 characters each;
// - the prices and the translations by the rules of a route (features/routes/model/route-form-schema.ts).

/** The hard limits of the api (NFR9 of docs/specs/PCAR-104/spec.md); those of a translation and a price are a route's. */
export const TOUR_LIMITS = {
  durationMinutes: { min: 1, max: 1440 },
  priceVnd: ROUTE_LIMITS.priceVnd,
  /** Lines of the itinerary. */
  items: 20,
  /** Characters of a free text line, in each language. */
  itemText: 120,
} as const;

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const TOUR_ERROR = {
  startRequired: 'startRequired',
  placeGone: ROUTE_ERROR.placeGone,
  durationRequired: ROUTE_ERROR.durationRequired,
  durationOutOfRange: ROUTE_ERROR.durationOutOfRange,
  priceNotNumber: ROUTE_ERROR.priceNotNumber,
  priceOutOfRange: ROUTE_ERROR.priceOutOfRange,
  visibleNeedsPrice: ROUTE_ERROR.visibleNeedsPrice,
  tooManyItems: 'tooManyItems',
  timeFormat: 'timeFormat',
  itemPlaceRequired: 'itemPlaceRequired',
  /** A free text line with no text in any language. */
  itemTextRequired: 'itemTextRequired',
  /** A free text line with no text in a Published language. */
  itemTextMissing: 'itemTextMissing',
  slugRequired: ROUTE_ERROR.slugRequired,
  slugFormat: ROUTE_ERROR.slugFormat,
  slugTaken: ROUTE_ERROR.slugTaken,
  nameRequired: ROUTE_ERROR.nameRequired,
  seoTitleRequired: ROUTE_ERROR.seoTitleRequired,
  seoDescriptionRequired: ROUTE_ERROR.seoDescriptionRequired,
  tooLong: ROUTE_ERROR.tooLong,
  tooManyLines: ROUTE_ERROR.tooManyLines,
  lineTooLong: ROUTE_ERROR.lineTooLong,
  image: ROUTE_ERROR.image,
  invalid: ROUTE_ERROR.invalid,
} as const satisfies Record<SharedErrorCode, SharedErrorCode> & Record<string, string>;

export type TourErrorCode = (typeof TOUR_ERROR)[keyof typeof TOUR_ERROR];

/** The text of a free text line in one language, which is in the tab of that language (ADM-TRIP02.24). */
export type ItemTextField = `itinerary[${number}].texts.${ContentLocale}`;

/** The name of a field of the form; most are also the `field` of the api, a price is `prices.<car>` here. */
export type TourField =
  | 'startPlaceId'
  | 'durationMinutes'
  | PriceField
  | 'isVisible'
  | typeof COVER_IMAGE_FIELD
  | 'itinerary'
  | `itinerary[${number}].time`
  | `itinerary[${number}].placeId`
  | `itinerary[${number}].texts`
  | ItemTextField
  | TranslationField;

export interface TourFieldError {
  /** The wrong field, or null for one the form does not show. */
  field: TourField | null;
  /** The language of the field, whose tab carries the error mark, or null. */
  locale: ContentLocale | null;
  error: TourErrorCode;
}

/**
 * A line of the itinerary: `key` keeps the row, and its focus, when the rows move. It holds the value of both kinds, so
 * a press on the wrong kind loses nothing (ADM-TRIP02.14); a save sends that of its kind only.
 */
export interface ItineraryRow {
  key: string;
  kind: ItineraryKind;
  /** The text of the field, read by readTime. */
  time: string;
  /** The place, or '' while the row has none. */
  placeId: string;
  texts: Record<ContentLocale, string>;
}

export interface TourFormValues {
  /** '' while no place is chosen. */
  startPlaceId: string;
  /** The text of the field, read by readWholeNumber. */
  durationMinutes: string;
  /** The text of each price field, read by readPrice; '' for no price. */
  prices: Record<VehicleType, string>;
  isVisible: boolean;
  itinerary: ItineraryRow[];
  translations: Record<ContentLocale, RouteTranslationValues>;
}

/** What a time field holds. */
export type TimeInput =
  | { status: 'empty' }
  | { status: 'valid'; value: string }
  | { status: 'invalid' };

/** "08:30", "8:30", and "0830" or "830", as the number pad of a phone may have no colon. */
const TIME = /^([01]?\d|2[0-3]):?([0-5]\d)$/;

/** Reads a time of day, as HH:MM. */
export function readTime(text: string): TimeInput {
  const trimmed = text.trim();
  if (trimmed === '') return { status: 'empty' };
  const [, hours, minutes] = TIME.exec(trimmed) ?? [];
  if (hours === undefined || minutes === undefined) return { status: 'invalid' };
  return { status: 'valid', value: `${hours.padStart(2, '0')}:${minutes}` };
}

/** ADM-TRIP02.14: "8:00" becomes "08:00" once the field is left; a text that is no time stays as typed. */
export function formatTime(text: string): string {
  const read = readTime(text);
  return read.status === 'valid' ? read.value : text;
}

let rowCount = 0;

/** A new empty line of the itinerary. */
export function itineraryRowOf(kind: ItineraryKind): ItineraryRow {
  rowCount += 1;
  return {
    key: `line-${String(rowCount)}`,
    kind,
    time: '',
    placeId: '',
    texts: byLocale(() => ''),
  };
}

/** The form of a new tour (/day-trips/new): hidden (AC15), nothing chosen or typed, every language an empty Draft. */
export function emptyTourForm(): TourFormValues {
  return {
    startPlaceId: '',
    durationMinutes: '',
    prices: { 'seat-4': '', 'seat-7': '' },
    isVisible: false,
    itinerary: [],
    translations: byLocale(emptyTranslation),
  };
}

/** The form of a saved tour, its prices in the digit groups of `locale`, the language of the admin. */
export function tourFormOf(tour: AdminTour, locale: Locale): TourFormValues {
  return {
    startPlaceId: tour.startPlaceId,
    durationMinutes: String(tour.durationMinutes),
    prices: priceTextsOf(tour.prices, locale),
    isVisible: tour.isVisible,
    itinerary: tour.itinerary.map((item): ItineraryRow => {
      const row = { ...itineraryRowOf(item.kind), time: item.time ?? '' };
      return item.kind === ITINERARY_KIND.place
        ? { ...row, placeId: item.placeId }
        : { ...row, texts: byLocale((code) => item.texts[code] ?? '') };
    }),
    translations: byLocale((code) => translationValuesOf(tour.translations[code])),
  };
}

function generalErrors(values: TourFormValues): TourFieldError[] {
  const errors: TourFieldError[] = [];
  const add = (field: TourField, error: TourErrorCode) =>
    errors.push({ field, locale: null, error });

  if (values.startPlaceId === '') add('startPlaceId', TOUR_ERROR.startRequired);
  const read = readWholeNumber(values.durationMinutes);
  const { min, max } = TOUR_LIMITS.durationMinutes;
  if (read.status === 'empty') add('durationMinutes', TOUR_ERROR.durationRequired);
  else if (read.status === 'invalid' || read.value < min || read.value > max)
    add('durationMinutes', TOUR_ERROR.durationOutOfRange);
  errors.push(...priceErrors(values.prices));
  // Under the switch (ADM-TRIP02.11), as the api names it: a price typed wrong is wrong on its own field.
  if (values.isVisible && hasNoPrice(values.prices)) add('isVisible', TOUR_ERROR.visibleNeedsPrice);
  return errors;
}

/** What is wrong with the itinerary card; the text of a language is wrong in its tab (itemTextErrors). */
function itineraryErrors(rows: readonly ItineraryRow[]): TourFieldError[] {
  if (rows.length > TOUR_LIMITS.items)
    return [{ field: 'itinerary', locale: null, error: TOUR_ERROR.tooManyItems }];
  return rows.flatMap((row, index) => {
    const errors: TourFieldError[] = [];
    const add = (part: 'time' | 'placeId' | 'texts', error: TourErrorCode) =>
      errors.push({ field: `itinerary[${index}].${part}`, locale: null, error });
    if (readTime(row.time).status === 'invalid') add('time', TOUR_ERROR.timeFormat);
    if (row.kind === ITINERARY_KIND.place) {
      if (row.placeId === '') add('placeId', TOUR_ERROR.itemPlaceRequired);
    } else if (CONTENT_LOCALES.every((locale) => isBlank(row.texts[locale])))
      add('texts', TOUR_ERROR.itemTextRequired);
    return errors;
  });
}

/** What is wrong with the free text lines in one language: each one is there when it is Published, and not too long. */
function itemTextErrors(locale: ContentLocale, values: TourFormValues): TourFieldError[] {
  const published = values.translations[locale].status === TRANSLATION_STATUS.published;
  return values.itinerary.flatMap((row, index): TourFieldError[] => {
    if (row.kind !== ITINERARY_KIND.text) return [];
    const field: ItemTextField = `itinerary[${index}].texts.${locale}`;
    const text = row.texts[locale];
    if (isBlank(text))
      return published ? [{ field, locale, error: TOUR_ERROR.itemTextMissing }] : [];
    return lengthOf(text) > TOUR_LIMITS.itemText
      ? [{ field, locale, error: TOUR_ERROR.tooLong }]
      : [];
  });
}

/**
 * What is wrong with the form, in its order: the general card, the itinerary, then language by language in the order of
 * the tabs, its fields then its free text lines. Empty when nothing is. The cover says its own error
 * (withTourCoverError).
 */
export function validateTourForm(values: TourFormValues): TourFieldError[] {
  return [
    ...generalErrors(values),
    ...itineraryErrors(values.itinerary),
    ...CONTENT_LOCALES.flatMap((locale) => [
      ...translationErrors(locale, values.translations[locale]),
      ...itemTextErrors(locale, values),
    ]),
  ];
}

function isAfterCover(error: TourFieldError): boolean {
  return error.locale !== null || (error.field?.startsWith('itinerary') ?? false);
}

/** `errors` with the error of the cover where the cover is in the form: after the general card, before the itinerary. */
export function withTourCoverError(errors: readonly TourFieldError[]): TourFieldError[] {
  const at = errors.findIndex(isAfterCover);
  if (at === -1) return [...errors, COVER_IMAGE_FIELD_ERROR];
  return [...errors.slice(0, at), COVER_IMAGE_FIELD_ERROR, ...errors.slice(at)];
}

function itemInputOf(row: ItineraryRow): ItineraryItemInput {
  const read = readTime(row.time);
  const time = read.status === 'valid' ? read.value : null;
  if (row.kind === ITINERARY_KIND.place) return { kind: row.kind, time, placeId: row.placeId };
  const texts = CONTENT_LOCALES.flatMap((locale) =>
    isBlank(row.texts[locale]) ? [] : [[locale, row.texts[locale].trim()] as const],
  );
  return { kind: row.kind, time, texts: Object.fromEntries(texts) };
}

/**
 * The body of POST and PUT, from a form validateTourForm found nothing wrong with: the lines in order, each with the
 * value of its kind only, and always the 6 languages, so a save keeps the text of every tab.
 */
export function tourInputOf(values: TourFormValues, coverImageId: string | null): TourInput {
  return {
    startPlaceId: values.startPlaceId,
    durationMinutes: numberOf(values.durationMinutes),
    prices: pricesInputOf(values.prices),
    isVisible: values.isVisible,
    coverImageId,
    itinerary: values.itinerary.map(itemInputOf),
    translations: byLocale((locale) => translationInputOf(values.translations[locale])),
  };
}

const INVALID: TourFieldError = { field: null, locale: null, error: TOUR_ERROR.invalid };
const ITEM_FIELD = /^itinerary\[(\d+)\]\.(time|placeId|texts)(?:\.([a-z]{2}))?$/;

/** The error of a field of a line of the itinerary, or null for any other field. */
function itemErrorOf({ field, rejectedValue }: ApiFieldError): TourFieldError | null {
  const [, line, part, locale] = ITEM_FIELD.exec(field) ?? [];
  if (line === undefined) return null;
  const index = Number(line);
  const blank = isBlankValue(rejectedValue);
  if (part === 'texts' && locale !== undefined) {
    if (!isContentLocale(locale)) return null;
    const error = blank ? TOUR_ERROR.itemTextMissing : TOUR_ERROR.tooLong;
    return { field: `itinerary[${index}].texts.${locale}`, locale, error };
  }
  if (locale !== undefined) return null;
  if (part === 'time')
    return { field: `itinerary[${index}].time`, locale: null, error: TOUR_ERROR.timeFormat };
  if (part === 'texts')
    return { field: `itinerary[${index}].texts`, locale: null, error: TOUR_ERROR.itemTextRequired };
  return {
    field: `itinerary[${index}].placeId`,
    locale: null,
    error: blank ? TOUR_ERROR.itemPlaceRequired : TOUR_ERROR.placeGone,
  };
}

function fieldErrorOf(apiError: ApiFieldError, sent: TourInput): TourFieldError {
  const { field, rejectedValue } = apiError;
  const blank = isBlankValue(rejectedValue);
  const general = (name: TourField, error: TourErrorCode): TourFieldError => ({
    field: name,
    locale: null,
    error,
  });
  switch (field) {
    case 'startPlaceId':
      return general(field, blank ? TOUR_ERROR.startRequired : TOUR_ERROR.placeGone);
    case 'durationMinutes':
      return general(field, blank ? TOUR_ERROR.durationRequired : TOUR_ERROR.durationOutOfRange);
    case 'isVisible':
      return rejectedValue === true ? general(field, TOUR_ERROR.visibleNeedsPrice) : INVALID;
    case COVER_IMAGE_FIELD:
      return COVER_IMAGE_FIELD_ERROR;
    case 'itinerary':
      return typeof rejectedValue === 'number' ? general(field, TOUR_ERROR.tooManyItems) : INVALID;
    default:
      return (
        priceErrorOf(field, sent.prices) ??
        itemErrorOf(apiError) ??
        translationErrorOf(apiError) ??
        INVALID
      );
  }
}

/**
 * The field errors of a 400 VALIDATION_FAILED, in the terms of the form, one per field, the first the api names. `sent`
 * is the body the api refused, which names the car of each price. A field the form does not show is an error of no
 * field; an error of the cover is an image the api no longer has, as one left unsaved for 24 hours.
 */
export function tourFieldErrorsOf(
  errors: readonly ApiFieldError[],
  sent: TourInput,
): TourFieldError[] {
  return onePerField(errors.map((error) => fieldErrorOf(error, sent)));
}
