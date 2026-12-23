import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import { type ApiFieldError } from '@/features/places/api/places';
import {
  type AdminRoute,
  type AdminRouteTranslation,
  type RouteInput,
  type RoutePrice,
  type RouteTranslationInput,
  TRANSLATION_STATUS,
  type TranslationStatus,
  type VehicleType,
  VEHICLE_TYPES,
} from '@/features/routes/api/routes';
import { type Locale } from '@/lib/i18n/config';

// The rules of the route form (ADM-ROUT02.7–.24; AC40, AC41), framework-free: the values of the form, their checks, the
// body of POST and PUT made from them, and the field errors of a 400 or a 409 ROUTE_SLUG_TAKEN of the api. The api checks
// the same rules (RouteInputRules of PCAR-92):
// - the origin, the destination, the distance and the duration, even of a hidden route; the destination not the origin;
// - each price a whole number of 1,000 to 100,000,000 dong, and at least one price for a visible route;
// - in each language, a slug of lowercase Latin letters, digits and single hyphens, and for a Published translation its
//   slug, name, title and meta description;
// - the hard limits of NFR10 on every text, counted in characters (code points) after trimming, as the api and the
//   VARCHAR of Postgres count them.
// What the price includes or not is a line per item, and an empty line is left out.
//
// A tour has the same prices and translations as a route, with the same rules, so the form of a tour
// (features/tours/model/tour-form-schema.ts) takes the parts below that say nothing of a route.

/** The hard limits of the api (NFR10 of docs/specs/PCAR-52/spec.md), above the SEO guide; `maxlength` of the fields. */
export const ROUTE_LIMITS = {
  slug: 100,
  name: 120,
  seoTitle: 120,
  seoDescription: 320,
  intro: 5000,
  /** Lines of what the price includes, or does not. */
  lines: 30,
  line: 200,
  stops: 20,
  distanceKm: { min: 1, max: 2000 },
  durationMinutes: { min: 1, max: 2880 },
  priceVnd: { min: 1000, max: 100_000_000 },
} as const;

/**
 * The lengths the SEO section of the SPEC suggests (ADM-ROUT02.20, .21): the title (without the brand the web adds) and
 * the meta description, about half in Korean, Chinese and Japanese, whose characters are twice as wide. Above them the
 * counter says "too long", and the form still saves.
 */
export const SEO_GUIDE = {
  seoTitle: { en: 42, vi: 42, ko: 20, zh: 20, ja: 20, fr: 42 },
  seoDescription: { en: 160, vi: 160, ko: 80, zh: 80, ja: 80, fr: 160 },
} as const satisfies Record<string, Record<ContentLocale, number>>;

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const ROUTE_ERROR = {
  originRequired: 'originRequired',
  destinationRequired: 'destinationRequired',
  sameAsOrigin: 'sameAsOrigin',
  /** The place was deleted since the form was opened. */
  placeGone: 'placeGone',
  distanceRequired: 'distanceRequired',
  distanceOutOfRange: 'distanceOutOfRange',
  durationRequired: 'durationRequired',
  durationOutOfRange: 'durationOutOfRange',
  priceNotNumber: 'priceNotNumber',
  priceOutOfRange: 'priceOutOfRange',
  visibleNeedsPrice: 'visibleNeedsPrice',
  stopRequired: 'stopRequired',
  tooManyStops: 'tooManyStops',
  slugRequired: 'slugRequired',
  slugFormat: 'slugFormat',
  slugTaken: 'slugTaken',
  nameRequired: 'nameRequired',
  seoTitleRequired: 'seoTitleRequired',
  seoDescriptionRequired: 'seoDescriptionRequired',
  /** Longer than the limit of its field in ROUTE_LIMITS. */
  tooLong: 'tooLong',
  tooManyLines: 'tooManyLines',
  lineTooLong: 'lineTooLong',
  /** The cover image field is wrong: it says why itself (ADM-ROUT02.14, AC41). */
  image: 'image',
  /** A field the form does not show: said in the error summary only. */
  invalid: 'invalid',
} as const;

export type RouteErrorCode = (typeof ROUTE_ERROR)[keyof typeof ROUTE_ERROR];

/** The errors a tour has too (features/tours/model/tour-form-schema.ts): all but those of the ends and the stops. */
export type SharedErrorCode = Exclude<
  RouteErrorCode,
  | 'originRequired'
  | 'destinationRequired'
  | 'sameAsOrigin'
  | 'distanceRequired'
  | 'distanceOutOfRange'
  | 'stopRequired'
  | 'tooManyStops'
>;

/** The text fields of one language, in the order of the form (ADM-ROUT02.18–.24). */
export const TRANSLATION_PARTS = [
  'slug',
  'name',
  'seoTitle',
  'seoDescription',
  'intro',
  'included',
  'excluded',
] as const;

export type TranslationPart = (typeof TRANSLATION_PARTS)[number];

/** The cover of the route, the one field outside the general card, the stops and the tabs (ADM-ROUT02.14). */
export const COVER_IMAGE_FIELD = 'coverImageId';

/** The price of a car, which the form names by the car; the api names it by its place in the body. */
export type PriceField = `prices.${VehicleType}`;

/** A text field of a language, named as the api names it. */
export type TranslationField = `translations.${ContentLocale}.${TranslationPart}`;

/** The name of a field of the form; most are also the `field` of the api, a price is `prices.<car>` here. */
export type RouteField =
  | 'originPlaceId'
  | 'destinationPlaceId'
  | 'distanceKm'
  | 'durationMinutes'
  | PriceField
  | 'isVisible'
  | typeof COVER_IMAGE_FIELD
  | 'stopPlaceIds'
  | `stopPlaceIds[${number}]`
  | TranslationField;

export interface RouteFieldError {
  /** The wrong field, or null for one the form does not show. */
  field: RouteField | null;
  /** The language of the field, whose tab carries the error mark, or null. */
  locale: ContentLocale | null;
  error: RouteErrorCode;
}

export interface PriceFieldError {
  field: PriceField;
  locale: null;
  error: SharedErrorCode;
}

export interface TranslationFieldError {
  field: TranslationField;
  locale: ContentLocale;
  error: SharedErrorCode;
}

/** The error of the cover in the summary of the form; the field itself says why. */
export const COVER_IMAGE_FIELD_ERROR = {
  field: COVER_IMAGE_FIELD,
  locale: null,
  error: ROUTE_ERROR.image,
} as const satisfies RouteFieldError;

/** The text of one language as the admin types it; a list of what the price includes is one item per line. */
export interface RouteTranslationValues {
  status: TranslationStatus;
  slug: string;
  name: string;
  seoTitle: string;
  seoDescription: string;
  intro: string;
  included: string;
  excluded: string;
}

/** A row of the stops: `key` keeps the row, and its focus, when the rows move, even two rows of one place. */
export interface RouteStopValue {
  key: string;
  /** The place, or '' while the row has none. */
  placeId: string;
}

export interface RouteFormValues {
  /** '' while no place is chosen. */
  originPlaceId: string;
  destinationPlaceId: string;
  /** The text of the field, read by readWholeNumber. */
  distanceKm: string;
  durationMinutes: string;
  /** The text of each price field, read by readPrice; '' for no price. */
  prices: Record<VehicleType, string>;
  isVisible: boolean;
  stops: RouteStopValue[];
  translations: Record<ContentLocale, RouteTranslationValues>;
}

/** What a number field holds. */
export type WholeNumberInput =
  | { status: 'empty' }
  | { status: 'valid'; value: number }
  | { status: 'invalid' };

/** What a price field holds (ADM-ROUT02.11). */
export type PriceInput =
  | { status: 'empty' }
  | { status: 'valid'; value: number }
  | { status: 'notNumber' }
  | { status: 'outOfRange' };

/** Digits only, or digits in groups of three split by one kind of separator: "1200000", "1.200.000" or "1,200,000". */
const WHOLE_NUMBER = /^(?:\d+|\d{1,3}(?:([.,])\d{3})(?:\1\d{3})*)$/;
const GROUP_SEPARATORS = /[.,]/g;
/** As CHECK ck_route_translations_slug_format of the api. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LINE_BREAK = /\r?\n/;

/** Reads a whole number the admin typed, with or without the digit groups of Vietnamese or English. */
export function readWholeNumber(text: string): WholeNumberInput {
  const trimmed = text.trim();
  if (trimmed === '') return { status: 'empty' };
  if (!WHOLE_NUMBER.test(trimmed)) return { status: 'invalid' };
  return { status: 'valid', value: Number(trimmed.replace(GROUP_SEPARATORS, '')) };
}

/** Reads a price field: "1200000", "1.200.000" and "1,200,000" are all 1,200,000 dong. */
export function readPrice(text: string): PriceInput {
  const read = readWholeNumber(text);
  if (read.status === 'empty') return read;
  if (read.status === 'invalid') return { status: 'notNumber' };
  const { min, max } = ROUTE_LIMITS.priceVnd;
  if (read.value < min || read.value > max) return { status: 'outOfRange' };
  return read;
}

/** A whole number in the digit groups of the language of the admin: "1.200.000" in Vietnamese, "1,200,000" in English. */
export function formatWholeNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

/** The items of a list typed one per line, each trimmed, the empty lines left out. */
export function linesOf(text: string): string[] {
  return text
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

let stopCount = 0;

/** A new row of the stops, at `placeId` or '' for an empty one. */
export function stopOf(placeId: string): RouteStopValue {
  stopCount += 1;
  return { key: `stop-${String(stopCount)}`, placeId };
}

/** A record of the 6 languages, made one by one. */
export function byLocale<T>(make: (locale: ContentLocale) => T): Record<ContentLocale, T> {
  const entries = CONTENT_LOCALES.map((locale) => [locale, make(locale)] as const);
  return Object.fromEntries(entries) as Record<ContentLocale, T>;
}

/** The text of a language nothing is typed in yet: an empty Draft. */
export function emptyTranslation(): RouteTranslationValues {
  return {
    status: TRANSLATION_STATUS.draft,
    slug: '',
    name: '',
    seoTitle: '',
    seoDescription: '',
    intro: '',
    included: '',
    excluded: '',
  };
}

/** The form of a new route (/routes/new): hidden (AC40), nothing chosen or typed, every language an empty Draft. */
export function emptyRouteForm(): RouteFormValues {
  return {
    originPlaceId: '',
    destinationPlaceId: '',
    distanceKm: '',
    durationMinutes: '',
    prices: { 'seat-4': '', 'seat-7': '' },
    isVisible: false,
    stops: [],
    translations: byLocale(emptyTranslation),
  };
}

/** The text of each price field of saved prices, in the digit groups of `locale`, the language of the admin. */
export function priceTextsOf(
  prices: readonly RoutePrice[],
  locale: Locale,
): Record<VehicleType, string> {
  const priceOf = (vehicleType: VehicleType) => {
    const price = prices.find((candidate) => candidate.vehicleType === vehicleType);
    return price ? formatWholeNumber(price.vnd, locale) : '';
  };
  return { 'seat-4': priceOf('seat-4'), 'seat-7': priceOf('seat-7') };
}

/** The fields of a saved translation. */
export function translationValuesOf(translation: RouteTranslationInput): RouteTranslationValues {
  return {
    status: translation.status,
    slug: translation.slug ?? '',
    name: translation.name ?? '',
    seoTitle: translation.seoTitle ?? '',
    seoDescription: translation.seoDescription ?? '',
    intro: translation.intro ?? '',
    included: translation.included.join('\n'),
    excluded: translation.excluded.join('\n'),
  };
}

/** The form of a saved route, its prices in the digit groups of `locale`, the language of the admin. */
export function routeFormOf(route: AdminRoute, locale: Locale): RouteFormValues {
  return {
    originPlaceId: route.originPlaceId,
    destinationPlaceId: route.destinationPlaceId,
    distanceKm: String(route.distanceKm),
    durationMinutes: String(route.durationMinutes),
    prices: priceTextsOf(route.prices, locale),
    isVisible: route.isVisible,
    stops: route.stopPlaceIds.map(stopOf),
    translations: byLocale((code) => translationValuesOf(route.translations[code])),
  };
}

/** The number of characters of a text once trimmed, as the api counts them. */
export function lengthOf(text: string): number {
  return [...text.trim()].length;
}

export function isBlank(text: string): boolean {
  return text.trim() === '';
}

/** What is wrong with the prices: each one typed wrong, on its own field. */
export function priceErrors(prices: Readonly<Record<VehicleType, string>>): PriceFieldError[] {
  return VEHICLE_TYPES.flatMap((vehicleType): PriceFieldError[] => {
    const read = readPrice(prices[vehicleType]);
    const field = `prices.${vehicleType}` as const;
    if (read.status === 'notNumber')
      return [{ field, locale: null, error: ROUTE_ERROR.priceNotNumber }];
    if (read.status === 'outOfRange')
      return [{ field, locale: null, error: ROUTE_ERROR.priceOutOfRange }];
    return [];
  });
}

/** Whether no car has a price, which a visible route or tour may not be saved with. */
export function hasNoPrice(prices: Readonly<Record<VehicleType, string>>): boolean {
  return VEHICLE_TYPES.every((vehicleType) => isBlank(prices[vehicleType]));
}

function generalErrors(values: RouteFormValues): RouteFieldError[] {
  const errors: RouteFieldError[] = [];
  const add = (field: RouteField, error: RouteErrorCode) =>
    errors.push({ field, locale: null, error });

  if (values.originPlaceId === '') add('originPlaceId', ROUTE_ERROR.originRequired);
  if (values.destinationPlaceId === '') add('destinationPlaceId', ROUTE_ERROR.destinationRequired);
  else if (values.destinationPlaceId === values.originPlaceId)
    add('destinationPlaceId', ROUTE_ERROR.sameAsOrigin);

  const numbers = [
    ['distanceKm', ROUTE_ERROR.distanceRequired, ROUTE_ERROR.distanceOutOfRange],
    ['durationMinutes', ROUTE_ERROR.durationRequired, ROUTE_ERROR.durationOutOfRange],
  ] as const;
  for (const [field, required, outOfRange] of numbers) {
    const read = readWholeNumber(values[field]);
    const { min, max } = ROUTE_LIMITS[field];
    if (read.status === 'empty') add(field, required);
    else if (read.status === 'invalid' || read.value < min || read.value > max)
      add(field, outOfRange);
  }

  errors.push(...priceErrors(values.prices));
  // Under the switch (ADM-ROUT02.13), as the api names it: a price typed wrong is wrong on its own field.
  if (values.isVisible && hasNoPrice(values.prices))
    add('isVisible', ROUTE_ERROR.visibleNeedsPrice);
  return errors;
}

function stopErrors(stops: readonly RouteStopValue[]): RouteFieldError[] {
  if (stops.length > ROUTE_LIMITS.stops)
    return [{ field: 'stopPlaceIds', locale: null, error: ROUTE_ERROR.tooManyStops }];
  return stops.flatMap((stop, index): RouteFieldError[] =>
    stop.placeId === ''
      ? [{ field: `stopPlaceIds[${index}]`, locale: null, error: ROUTE_ERROR.stopRequired }]
      : [],
  );
}

/** The error of a field the SEO of a Published translation needs, by its part. */
const REQUIRED_ERROR = {
  slug: ROUTE_ERROR.slugRequired,
  name: ROUTE_ERROR.nameRequired,
  seoTitle: ROUTE_ERROR.seoTitleRequired,
  seoDescription: ROUTE_ERROR.seoDescriptionRequired,
} as const;

/** What is wrong with the text of a language, field by field in the order of its tab. */
export function translationErrors(
  locale: ContentLocale,
  values: RouteTranslationValues,
): TranslationFieldError[] {
  const errors: TranslationFieldError[] = [];
  const add = (part: TranslationPart, error: SharedErrorCode) =>
    errors.push({ field: `translations.${locale}.${part}`, locale, error });
  const published = values.status === TRANSLATION_STATUS.published;

  for (const part of ['slug', 'name', 'seoTitle', 'seoDescription'] as const) {
    const text = values[part];
    if (isBlank(text)) {
      if (published) add(part, REQUIRED_ERROR[part]);
    } else if (lengthOf(text) > ROUTE_LIMITS[part]) add(part, ROUTE_ERROR.tooLong);
    else if (part === 'slug' && !SLUG.test(text.trim())) add(part, ROUTE_ERROR.slugFormat);
  }
  if (lengthOf(values.intro) > ROUTE_LIMITS.intro) add('intro', ROUTE_ERROR.tooLong);
  for (const part of ['included', 'excluded'] as const) {
    const lines = linesOf(values[part]);
    if (lines.some((line) => [...line].length > ROUTE_LIMITS.line))
      add(part, ROUTE_ERROR.lineTooLong);
    else if (lines.length > ROUTE_LIMITS.lines) add(part, ROUTE_ERROR.tooManyLines);
  }
  return errors;
}

/**
 * What is wrong with the form, in its order: the general fields, the stops, then language by language in the order of
 * the tabs, field by field. Empty when nothing is. The cover says its own error (withCoverImageError).
 */
export function validateRouteForm(values: RouteFormValues): RouteFieldError[] {
  return [
    ...generalErrors(values),
    ...stopErrors(values.stops),
    ...CONTENT_LOCALES.flatMap((locale) => translationErrors(locale, values.translations[locale])),
  ];
}

function isAfterCover(error: RouteFieldError): boolean {
  return error.locale !== null || (error.field?.startsWith('stopPlaceIds') ?? false);
}

/** `errors` with the error of the cover where the cover is in the form: after the general card, before the stops. */
export function withCoverImageError(errors: readonly RouteFieldError[]): RouteFieldError[] {
  const at = errors.findIndex(isAfterCover);
  if (at === -1) return [...errors, COVER_IMAGE_FIELD_ERROR];
  return [...errors.slice(0, at), COVER_IMAGE_FIELD_ERROR, ...errors.slice(at)];
}

/** The text of a field as the api takes it: trimmed, null when there is none. */
export function textOrNull(text: string): string | null {
  return isBlank(text) ? null : text.trim();
}

/** The prices of the body: one for each car whose field has one. */
export function pricesInputOf(prices: Readonly<Record<VehicleType, string>>): RoutePrice[] {
  return VEHICLE_TYPES.flatMap((vehicleType): RoutePrice[] => {
    const read = readPrice(prices[vehicleType]);
    return read.status === 'valid' ? [{ vehicleType, vnd: read.value }] : [];
  });
}

/** The number of a field readWholeNumber found valid. */
export function numberOf(text: string): number {
  const read = readWholeNumber(text);
  return read.status === 'valid' ? read.value : Number.NaN;
}

/** The text of a language as the api takes it: trimmed, null for an empty text, a list of its lines. */
export function translationInputOf(translation: RouteTranslationValues): RouteTranslationInput {
  return {
    status: translation.status,
    slug: textOrNull(translation.slug),
    name: textOrNull(translation.name),
    seoTitle: textOrNull(translation.seoTitle),
    seoDescription: textOrNull(translation.seoDescription),
    intro: textOrNull(translation.intro),
    included: linesOf(translation.included),
    excluded: linesOf(translation.excluded),
  };
}

/**
 * The body of POST and PUT, from a form validateRouteForm found nothing wrong with: numbers, a price for each car whose
 * field has one, the stops in order, and always the 6 languages, trimmed, null for an empty text, so a save keeps the
 * text of every tab.
 */
export function routeInputOf(values: RouteFormValues, coverImageId: string | null): RouteInput {
  return {
    originPlaceId: values.originPlaceId,
    destinationPlaceId: values.destinationPlaceId,
    distanceKm: numberOf(values.distanceKm),
    durationMinutes: numberOf(values.durationMinutes),
    prices: pricesInputOf(values.prices),
    isVisible: values.isVisible,
    coverImageId,
    stopPlaceIds: values.stops.map((stop) => stop.placeId),
    translations: byLocale((locale) => translationInputOf(values.translations[locale])),
  };
}

/**
 * Whether the slug of a translation published before now differs from the saved one: the old URL then moves to the new
 * one (ADM-ROUT02.18, AC30). `saved` is undefined for a new route.
 */
export function slugChanged(saved: AdminRouteTranslation | undefined, slug: string): boolean {
  if (saved?.publishedAt == null || saved.slug === null) return false;
  return slug.trim() !== saved.slug;
}

const INVALID = {
  field: null,
  locale: null,
  error: ROUTE_ERROR.invalid,
} as const satisfies RouteFieldError;
const PRICE_FIELD = /^prices\[(\d+)\]\.vnd$/;
const STOP_FIELD = /^stopPlaceIds\[(\d+)\]$/;
const TRANSLATION_FIELD =
  /^translations\.([a-z]{2})\.(slug|name|seoTitle|seoDescription|intro|included|excluded)(\[\d+\])?$/;

/** Whether the value the api refused was missing or blank. */
export function isBlankValue(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && isBlank(value));
}

function isTranslationPart(value: string): value is TranslationPart {
  return (TRANSLATION_PARTS as readonly string[]).includes(value);
}

/** The error of a price a 400 names by its place in the body, `prices[0].vnd`, or null for any other field. */
export function priceErrorOf(field: string, sent: readonly RoutePrice[]): PriceFieldError | null {
  const price = PRICE_FIELD.exec(field);
  const vehicleType = price ? sent[Number(price[1])]?.vehicleType : undefined;
  return vehicleType
    ? { field: `prices.${vehicleType}`, locale: null, error: ROUTE_ERROR.priceOutOfRange }
    : null;
}

/** The error of a text field a 400 names, `translations.vi.slug` or a line of a list, or null for any other field. */
export function translationErrorOf({
  field,
  rejectedValue,
}: ApiFieldError): TranslationFieldError | null {
  const translation = TRANSLATION_FIELD.exec(field);
  const locale = translation?.[1];
  const part = translation?.[2];
  if (
    locale === undefined ||
    part === undefined ||
    !isContentLocale(locale) ||
    !isTranslationPart(part)
  )
    return null;
  const isLine = translation?.[3] !== undefined;
  const at = (error: SharedErrorCode): TranslationFieldError => ({
    field: `translations.${locale}.${part}`,
    locale,
    error,
  });
  if (part === 'included' || part === 'excluded') {
    if (isLine) return at(ROUTE_ERROR.lineTooLong);
    return typeof rejectedValue === 'number' ? at(ROUTE_ERROR.tooManyLines) : null;
  }
  if (part === 'intro') return at(ROUTE_ERROR.tooLong);
  if (isBlankValue(rejectedValue)) return at(REQUIRED_ERROR[part]);
  if (
    part === 'slug' &&
    typeof rejectedValue === 'string' &&
    lengthOf(rejectedValue) <= ROUTE_LIMITS.slug
  )
    return at(ROUTE_ERROR.slugFormat);
  return at(ROUTE_ERROR.tooLong);
}

function placeErrorOf(
  field: 'originPlaceId' | 'destinationPlaceId',
  rejectedValue: unknown,
  sent: RouteInput,
): RouteFieldError {
  const at = (error: RouteErrorCode): RouteFieldError => ({ field, locale: null, error });
  if (isBlankValue(rejectedValue))
    return at(
      field === 'originPlaceId' ? ROUTE_ERROR.originRequired : ROUTE_ERROR.destinationRequired,
    );
  if (field === 'destinationPlaceId' && rejectedValue === sent.originPlaceId)
    return at(ROUTE_ERROR.sameAsOrigin);
  return at(ROUTE_ERROR.placeGone);
}

function fieldErrorOf({ field, rejectedValue }: ApiFieldError, sent: RouteInput): RouteFieldError {
  const general = (name: RouteField, error: RouteErrorCode): RouteFieldError => ({
    field: name,
    locale: null,
    error,
  });
  if (field === 'originPlaceId' || field === 'destinationPlaceId')
    return placeErrorOf(field, rejectedValue, sent);
  if (field === 'distanceKm')
    return general(
      field,
      isBlankValue(rejectedValue) ? ROUTE_ERROR.distanceRequired : ROUTE_ERROR.distanceOutOfRange,
    );
  if (field === 'durationMinutes')
    return general(
      field,
      isBlankValue(rejectedValue) ? ROUTE_ERROR.durationRequired : ROUTE_ERROR.durationOutOfRange,
    );
  if (field === 'isVisible')
    return rejectedValue === true ? general(field, ROUTE_ERROR.visibleNeedsPrice) : INVALID;
  if (field === COVER_IMAGE_FIELD) return COVER_IMAGE_FIELD_ERROR;
  if (field === 'stopPlaceIds')
    return typeof rejectedValue === 'number' ? general(field, ROUTE_ERROR.tooManyStops) : INVALID;

  const stop = STOP_FIELD.exec(field);
  if (stop)
    return general(
      `stopPlaceIds[${Number(stop[1])}]`,
      isBlankValue(rejectedValue) ? ROUTE_ERROR.stopRequired : ROUTE_ERROR.placeGone,
    );
  return (
    priceErrorOf(field, sent.prices) ?? translationErrorOf({ field, rejectedValue }) ?? INVALID
  );
}

/** `errors` with only the first of each field; an error of no field stays. */
export function onePerField<T extends { field: string | null }>(errors: readonly T[]): T[] {
  const seen = new Set<string>();
  return errors.filter(({ field }) => {
    if (field === null) return true;
    if (seen.has(field)) return false;
    seen.add(field);
    return true;
  });
}

/**
 * The field errors of a 400 VALIDATION_FAILED, in the terms of the form, one per field, the first the api names. `sent`
 * is the body the api refused, which names the car of each price. A field the form does not show is an error of no
 * field; an error of the cover is an image the api no longer has, as one left unsaved for 24 hours.
 */
export function routeFieldErrorsOf(
  errors: readonly ApiFieldError[],
  sent: RouteInput,
): RouteFieldError[] {
  return onePerField(errors.map((error) => fieldErrorOf(error, sent)));
}

/**
 * The error of a 409 ROUTE_SLUG_TAKEN or TOUR_SLUG_TAKEN: the slug of `locale` is that of another route (AC41), or of
 * another tour (AC16 of PCAR-104).
 */
export function slugTakenError(locale: string): TranslationFieldError | typeof INVALID {
  if (!isContentLocale(locale)) return INVALID;
  return { field: `translations.${locale}.slug`, locale, error: ROUTE_ERROR.slugTaken };
}
