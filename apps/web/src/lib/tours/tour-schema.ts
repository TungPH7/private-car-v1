import * as z from 'zod';

import { type Locale, locales } from '~/config/i18n';
import {
  type ImageRef,
  imageRefSchema,
  isRouteSlug,
  type LocalizedSlug,
  localizedSlugSchema,
  type RoutePrice,
  routePriceSchema,
} from '~/lib/routes/route-schema';

/**
 * The public day trips of the api as the web uses them (API Contract "Tour công khai" of the plan of Epic PCAR-104):
 * `GET /api/v1/tours?locale=` and `GET /api/v1/tours/{slug}?locale=`, and the hourly packages ("Gói thuê theo giờ công
 * khai"): `GET /api/v1/hourly-packages`. The response is data from outside the web: the schemas check its shape, and a
 * response of another shape fails as a whole, so the page keeps its last good data (NFR3).
 * Fields the contract does not have are left out. The types of PCAR-52 the contract reuses (`ImageRef`, `RoutePrice`, `LocalizedSlug`) come from
 * `route-schema.ts`, with their schemas.
 */

/**
 * The endpoint of the public day trips: `GET TOURS_API_PATH?locale=` lists the visible tours of a language, and
 * `GET TOURS_API_PATH/{slug}?locale=` reads one of them.
 */
export const TOURS_API_PATH = '/api/v1/tours';

/** The endpoint of the hourly packages, the same in every language (API Contract "Gói thuê theo giờ công khai"). */
export const HOURLY_PACKAGES_API_PATH = '/api/v1/hourly-packages';

/**
 * Whether a value has the format of a tour slug: the rule of the route slugs (ADR-0005), at most 100 characters; the api
 * answers 400 to any other.
 */
export function isTourSlug(value: string): boolean {
  return isRouteSlug(value);
}

/** A place with its name only: the start city of a tour. */
export interface PlaceName {
  readonly id: string;
  /** The name in the language of the request. */
  readonly name: string;
}

export interface TourSummary {
  readonly id: string;
  /** The current slug in the language of the request. */
  readonly slug: string;
  /** The name of the tour: its H1, and the text of the link of its card and of the footer. */
  readonly name: string;
  /** The start city. */
  readonly startPlace: PlaceName;
  readonly durationMinutes: number;
  /** At least one, in the order of the vehicle types. */
  readonly prices: readonly RoutePrice[];
  readonly coverImage: ImageRef | null;
  /** Every published translation, the one of the request included, in the order of the languages. */
  readonly alternates: readonly LocalizedSlug[];
}

export interface TourListResponse {
  readonly locale: Locale;
  /** `null` when the admin has set no exchange rate: the web shows VND only. */
  readonly vndPerUsd: number | null;
  /** The languages with at least one visible tour: the hreflang of the list (AC2) and the sitemap (AC9). */
  readonly localesWithTours: readonly Locale[];
  /** The visible tours in this language, in the order of the admin. */
  readonly tours: readonly TourSummary[];
}

/** A place of an itinerary, in the language of the request. */
export interface ItineraryPlace {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly image: ImageRef | null;
}

/** One row of the itinerary of a tour: a place, or free text such as "Lunch". */
export type ItineraryItem =
  | {
      readonly kind: 'PLACE';
      /** The time on the clock in Vietnam, as `08:30`, or `null`: the row shows no time. */
      readonly time: string | null;
      readonly place: ItineraryPlace;
    }
  | {
      readonly kind: 'TEXT';
      readonly time: string | null;
      /** The text of the published translation in the language of the request. */
      readonly text: string;
    };

export interface TourDetail extends TourSummary {
  /** The name of the published English translation, for the message of the booking form; `null` with none (NFR8). */
  readonly nameEn: string | null;
  readonly seoTitle: string;
  readonly seoDescription: string;
  /** Plain text; a blank line separates paragraphs. */
  readonly intro: string | null;
  readonly included: readonly string[];
  readonly excluded: readonly string[];
  /** In the order of the admin, at most 20 rows. */
  readonly itinerary: readonly ItineraryItem[];
}

export interface TourDetailResponse {
  readonly locale: Locale;
  readonly vndPerUsd: number | null;
  /** A `tour.slug` other than the slug of the URL means an old slug: the page redirects with 308 (AC9). */
  readonly tour: TourDetail;
}

/** The price of one car in an hourly package: the package itself, then what goes beyond it. */
export interface HourlyPackagePrice extends RoutePrice {
  /** The price of each extra hour; `null`: the page has no such line. */
  readonly extraHourVnd: number | null;
  /** The price of each extra kilometre; `null`: the page has no such line. */
  readonly extraKmVnd: number | null;
}

/** A car and its driver for a number of hours, up to a number of kilometres. */
export interface HourlyPackage {
  /** Changes each time the admin saves the packages, so it is good for one render only. */
  readonly id: string;
  readonly hours: number;
  readonly kmLimit: number;
  /** At least one, in the order of the vehicle types; a car with no price is not here. */
  readonly prices: readonly HourlyPackagePrice[];
}

export interface HourlyPackagesResponse {
  /** `null` when the admin has set no exchange rate: the web shows VND only. */
  readonly vndPerUsd: number | null;
  /** In the order of the admin; empty while there is no package. */
  readonly packages: readonly HourlyPackage[];
}

/** A time of an itinerary, `HH:mm` on a 24-hour clock. */
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const positiveInteger = z.number().int().positive();

const tourSummaryShape = {
  id: z.string(),
  slug: z.string().refine(isTourSlug),
  name: z.string(),
  startPlace: z.object({ id: z.string(), name: z.string() }),
  durationMinutes: positiveInteger,
  prices: z.array(routePriceSchema).min(1),
  coverImage: imageRefSchema.nullable(),
  alternates: z.array(localizedSlugSchema),
};

const itineraryTimeSchema = z.string().regex(TIME_PATTERN).nullable();

const itineraryItemSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('PLACE'),
    time: itineraryTimeSchema,
    place: z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      image: imageRefSchema.nullable(),
    }),
  }),
  z.object({ kind: z.literal('TEXT'), time: itineraryTimeSchema, text: z.string() }),
]);

/** The response of `GET /api/v1/tours?locale=`. */
export const tourListResponseSchema: z.ZodType<TourListResponse, unknown> = z.object({
  locale: z.enum(locales),
  vndPerUsd: positiveInteger.nullable(),
  localesWithTours: z.array(z.enum(locales)),
  tours: z.array(z.object(tourSummaryShape)),
});

/** The response of `GET /api/v1/hourly-packages`. */
export const hourlyPackagesResponseSchema: z.ZodType<HourlyPackagesResponse, unknown> = z.object({
  vndPerUsd: positiveInteger.nullable(),
  packages: z.array(
    z.object({
      id: z.string(),
      hours: positiveInteger,
      kmLimit: positiveInteger,
      prices: z
        .array(
          routePriceSchema.extend({
            extraHourVnd: positiveInteger.nullable(),
            extraKmVnd: positiveInteger.nullable(),
          }),
        )
        .min(1),
    }),
  ),
});

/** The response of `GET /api/v1/tours/{slug}?locale=`. */
export const tourDetailResponseSchema: z.ZodType<TourDetailResponse, unknown> = z.object({
  locale: z.enum(locales),
  vndPerUsd: positiveInteger.nullable(),
  tour: z.object({
    ...tourSummaryShape,
    nameEn: z.string().nullable(),
    seoTitle: z.string(),
    seoDescription: z.string(),
    intro: z.string().nullable(),
    included: z.array(z.string()),
    excluded: z.array(z.string()),
    itinerary: z.array(itineraryItemSchema),
  }),
});
