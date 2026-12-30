import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import {
  type AdminVehicleType,
  AMENITIES,
  type Amenity,
  type UpdateVehicleTypeInput,
} from '@/features/fleet/api/vehicle-types';
import { byLocale, isBlank, lengthOf } from '@/features/info-pages/model/info-page-rules';
import { type ApiFieldError } from '@/features/places/api/places';

// The rules of the form of a vehicle type (ADM-FLT02.3–.5; AC13 of PCAR-154), framework-free: the values of the form,
// their checks, the body of PUT made from them, and the field errors of a 400 of the api. The api checks the same rules
// (VehicleTypeInputRules of PCAR-191): a model in English, at most 120 characters of one line in any language, and whole
// numbers of bags from 0 to 9. Lengths count characters (code points) after trimming, as the api does.

/** The most characters of a model. */
export const MODEL_MAX = 120;

/** The bounds of the numbers of suitcases and bags. */
export const BAGS_RANGE = { min: 0, max: 9 } as const;

/** The language every vehicle type must have a model in. */
const REQUIRED_LOCALE: ContentLocale = 'en';

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const VEHICLE_TYPE_ERROR = {
  modelRequired: 'modelRequired',
  modelTooLong: 'modelTooLong',
  bagsOutOfRange: 'bagsOutOfRange',
  /** The image field is wrong: it says why itself. */
  image: 'image',
  /** A field the form cannot send wrong: said in the error summary only. */
  invalid: 'invalid',
} as const;
export type VehicleTypeErrorCode = (typeof VEHICLE_TYPE_ERROR)[keyof typeof VEHICLE_TYPE_ERROR];

export const IMAGE_FIELD = 'imageId';

export const BAG_FIELDS = ['largeSuitcases', 'smallBags'] as const;
export type BagField = (typeof BAG_FIELDS)[number];

/** The name of a field of the form, which is also the `field` of the api for it. */
export type VehicleTypeField = typeof IMAGE_FIELD | BagField | `models.${ContentLocale}`;

export interface VehicleTypeFieldError {
  /** The wrong field, or null for one the form cannot send wrong. */
  field: VehicleTypeField | null;
  /** The language of the field, whose tab carries the error mark, or null. */
  locale: ContentLocale | null;
  error: VehicleTypeErrorCode;
}

/** The error of the image field in the summary of the form; the field itself says why. */
export const IMAGE_FIELD_ERROR: VehicleTypeFieldError = {
  field: IMAGE_FIELD,
  locale: null,
  error: VEHICLE_TYPE_ERROR.image,
};

/** What the admin types: every text as it is in its field, empty for what the vehicle type does not have. */
export interface VehicleTypeFormValues {
  models: Record<ContentLocale, string>;
  largeSuitcases: string;
  smallBags: string;
  amenities: Amenity[];
}

/** The form of a saved vehicle type. */
export function vehicleTypeFormOf(saved: AdminVehicleType): VehicleTypeFormValues {
  return {
    models: byLocale((locale) => saved.models[locale] ?? ''),
    largeSuitcases: saved.largeSuitcases?.toString() ?? '',
    smallBags: saved.smallBags?.toString() ?? '',
    amenities: saved.amenities,
  };
}

/** The amenities with one more or one less, in the order of the web. */
export function withAmenity(amenities: Amenity[], changed: Amenity, isOn: boolean): Amenity[] {
  return AMENITIES.filter((one) => (one === changed ? isOn : amenities.includes(one)));
}

/** Whether anything in the form differs from what is saved. */
export function hasChanges(values: VehicleTypeFormValues, saved: VehicleTypeFormValues): boolean {
  return (
    CONTENT_LOCALES.some((locale) => values.models[locale] !== saved.models[locale]) ||
    BAG_FIELDS.some((field) => values[field] !== saved[field]) ||
    AMENITIES.some((one) => values.amenities.includes(one) !== saved.amenities.includes(one))
  );
}

/** A model as it is saved: one line, as a text pasted into a field may bring a tab, which the api refuses. */
function modelOf(text: string): string {
  return text.replace(/\p{Cc}+/gu, ' ').trim();
}

/** A number of bags, or null for a text that is none from 0 to 9. */
function bagsOf(text: string): number | null {
  const typed = text.trim();
  if (!/^[0-9]+$/.test(typed)) return null;
  const count = Number(typed);
  return count <= BAGS_RANGE.max ? count : null;
}

/** What is wrong with the form, in the order of its fields; empty when nothing is. */
export function validateVehicleType(values: VehicleTypeFormValues): VehicleTypeFieldError[] {
  const models = CONTENT_LOCALES.flatMap((locale): VehicleTypeFieldError[] => {
    const model = modelOf(values.models[locale]);
    const field = `models.${locale}` as const;
    if (locale === REQUIRED_LOCALE && model === '')
      return [{ field, locale, error: VEHICLE_TYPE_ERROR.modelRequired }];
    if (lengthOf(model) > MODEL_MAX)
      return [{ field, locale, error: VEHICLE_TYPE_ERROR.modelTooLong }];
    return [];
  });
  const bags = BAG_FIELDS.filter((field) => bagsOf(values[field]) === null).map(
    (field): VehicleTypeFieldError => ({
      field,
      locale: null,
      error: VEHICLE_TYPE_ERROR.bagsOutOfRange,
    }),
  );
  return [...models, ...bags];
}

/** The body of PUT, from values that passed their checks: null for a language with no model, never left out. */
export function vehicleTypeInputOf(
  values: VehicleTypeFormValues,
  imageId: string | null,
  version: number,
): UpdateVehicleTypeInput {
  return {
    imageId,
    models: byLocale((locale) => modelOf(values.models[locale]) || null),
    largeSuitcases: Number(values.largeSuitcases),
    smallBags: Number(values.smallBags),
    amenities: values.amenities,
    version,
  };
}

const MODEL_FIELD = /^models\.([a-z]{2})$/;

/** The error of a model the api refused, told by the value it refused: none for one left empty. */
function refusedModelError(rejectedValue: unknown): VehicleTypeErrorCode {
  const isEmpty =
    rejectedValue === null ||
    rejectedValue === undefined ||
    (typeof rejectedValue === 'string' && isBlank(rejectedValue));
  return isEmpty ? VEHICLE_TYPE_ERROR.modelRequired : VEHICLE_TYPE_ERROR.modelTooLong;
}

/**
 * The field errors of a 400 VALIDATION_FAILED, in the terms of the form. An error of the image is one the api no longer
 * has, as one left unsaved for 24 hours; a field the form cannot send wrong is an error of no field.
 */
export function vehicleTypeFieldErrorsOf(
  errors: readonly ApiFieldError[],
): VehicleTypeFieldError[] {
  return errors.map(({ field, rejectedValue }): VehicleTypeFieldError => {
    if (field === IMAGE_FIELD) return IMAGE_FIELD_ERROR;
    const bagField = BAG_FIELDS.find((candidate) => candidate === field);
    if (bagField !== undefined)
      return { field: bagField, locale: null, error: VEHICLE_TYPE_ERROR.bagsOutOfRange };
    const locale = MODEL_FIELD.exec(field)?.[1];
    if (locale === undefined || !isContentLocale(locale))
      return { field: null, locale: null, error: VEHICLE_TYPE_ERROR.invalid };
    return { field: `models.${locale}`, locale, error: refusedModelError(rejectedValue) };
  });
}
