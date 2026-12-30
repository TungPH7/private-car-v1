import * as z from 'zod';

import { type Locale, locales } from '~/config/i18n';
import {
  type ImageRef,
  imageRefSchema,
  type VehicleType,
  vehicleTypes,
} from '~/lib/routes/route-schema';
import type { RevalidationTag } from '~/lib/site-settings/revalidation';

/**
 * The vehicle types of the api as the web uses them (API Contract "Loại xe công khai" of the plan of Epic PCAR-154):
 * `GET /api/v1/vehicle-types?locale=`. The response is data from outside the web: the schema checks its shape, and a
 * response of another shape fails as a whole, so the page keeps its last good data (NFR5).
 */

/** The endpoint of the vehicle types: `GET VEHICLE_TYPES_API_PATH?locale=`. */
export const VEHICLE_TYPES_API_PATH = '/api/v1/vehicle-types';

/** The tag of the vehicle types and the drivers in the cache of the web; the api sends it in a call of its own. */
export const FLEET_TAG = 'fleet' as const satisfies RevalidationTag;

/** The logical href of the page of the cars (USR-FLT01), the same in every language (Q2 of the SPEC). */
export const CARS_HREF = '/cars';

/** The amenities of a car, in the fixed order of the page. */
export const amenities = [
  'air-conditioning',
  'bottled-water',
  'phone-charger',
  'wifi',
  'child-seat',
] as const;
export type Amenity = (typeof amenities)[number];

/** A text of the admin; `locale` is `en` when it has none in the language asked for. */
export interface TextInLocale {
  readonly text: string;
  readonly locale: Locale;
}

export interface VehicleTypeDetails {
  readonly code: VehicleType;
  readonly seats: number;
  /** The most passengers of the car, without the driver. */
  readonly passengers: number;
  /** This one and the fields under it are empty until the admin fills them in (AC3). */
  readonly image: ImageRef | null;
  /** Such as "Toyota Vios, Hyundai Accent or similar". */
  readonly model: TextInLocale | null;
  readonly largeSuitcases: number | null;
  readonly smallBags: number | null;
  /** The ones the car has, in the order of `amenities`. */
  readonly amenities: readonly Amenity[];
}

export interface VehicleTypeListResponse {
  readonly locale: Locale;
  /** Every vehicle type, in the order of the api. */
  readonly vehicleTypes: readonly VehicleTypeDetails[];
}

const localeSchema = z.enum(locales);
/** A text of the admin, in every list of the fleet. */
export const textInLocaleSchema: z.ZodType<TextInLocale, unknown> = z.object({
  text: z.string(),
  locale: localeSchema,
});
const positiveInteger = z.number().int().positive();
const luggageCount = z.number().int().nonnegative().nullable();

/** The response of `GET /api/v1/vehicle-types?locale=`. */
export const vehicleTypeListResponseSchema: z.ZodType<VehicleTypeListResponse, unknown> = z.object({
  locale: localeSchema,
  vehicleTypes: z.array(
    z.object({
      code: z.enum(vehicleTypes),
      seats: positiveInteger,
      passengers: positiveInteger,
      image: imageRefSchema.nullable(),
      model: textInLocaleSchema.nullable(),
      largeSuitcases: luggageCount,
      smallBags: luggageCount,
      amenities: z.array(z.enum(amenities)),
    }),
  ),
});
