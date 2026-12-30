import * as z from 'zod';

import { type Locale, locales } from '~/config/i18n';
import { type TextInLocale, textInLocaleSchema } from '~/lib/fleet/vehicle-type-schema';
import { type ImageRef, imageRefSchema } from '~/lib/routes/route-schema';

/**
 * The drivers of the api as the web uses them (API Contract "Tài xế công khai" of the plan of Epic PCAR-154):
 * `GET /api/v1/drivers?locale=`. The api lists only the drivers who show and agree to it, so an empty list is an answer
 * (AC8). A response of another shape fails as a whole, so the page keeps its last good data (NFR5).
 */

/** The endpoint of the drivers: `GET DRIVERS_API_PATH?locale=`. */
export const DRIVERS_API_PATH = '/api/v1/drivers';

/** The logical href of the page of the drivers (USR-FLT02), the same in every language (Q2 of the SPEC). */
export const DRIVERS_HREF = '/drivers';

/** Where a driver may live: the places whose name the web has in every language. */
export const homePlaces = ['da-nang', 'hoi-an', 'hue', 'quang-tri', 'quang-binh'] as const;
export type HomePlace = (typeof homePlaces)[number];

export interface Driver {
  readonly id: string;
  readonly firstName: string;
  /** The portrait, at the size of its large version; the web serves it at `/driver-photos/{key}-{size}.jpg`. */
  readonly photo: ImageRef;
  /** The languages the driver speaks, in the order of `locales`. */
  readonly languages: readonly Locale[];
  /** The year the driver started to drive. */
  readonly drivingSince: number;
  readonly homePlace: HomePlace;
  /** This text and the next one fall back to English each on its own. */
  readonly highlight: TextInLocale;
  readonly introduction: TextInLocale;
}

export interface DriverListResponse {
  readonly locale: Locale;
  /** The drivers who show, in the order of the admin. */
  readonly drivers: readonly Driver[];
}

const localeSchema = z.enum(locales);

/** The response of `GET /api/v1/drivers?locale=`. */
export const driverListResponseSchema: z.ZodType<DriverListResponse, unknown> = z.object({
  locale: localeSchema,
  drivers: z.array(
    z.object({
      id: z.string(),
      firstName: z.string(),
      photo: imageRefSchema,
      languages: z.array(localeSchema),
      drivingSince: z.number().int().positive(),
      homePlace: z.enum(homePlaces),
      highlight: textInLocaleSchema,
      introduction: textInLocaleSchema,
    }),
  ),
});
