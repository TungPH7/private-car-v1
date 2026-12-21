import * as z from 'zod';

import { type Locale, locales } from '~/config/i18n';

/**
 * The public routes of the api as the web uses them (API Contract "Tuyến công khai" of the plan of PCAR-52):
 * `GET /api/v1/routes?locale=` and `GET /api/v1/routes/{slug}?locale=`. The response is data from outside the web: these
 * schemas check its shape, and a response of another shape fails as a whole, so the page keeps its last good data
 * (NFR3). Fields the contract does not have are left out. The api checks the limits of each value when the admin saves
 * it; the web checks what it relies on to render: types, whole numbers, known languages and vehicles, and the format of
 * slugs and image keys, which become URLs.
 */

/**
 * The endpoint of the public routes (API Contract "Tuyến công khai"): `GET ROUTES_API_PATH?locale=` lists the visible
 * routes of a language, and `GET ROUTES_API_PATH/{slug}?locale=` reads one of them.
 */
export const ROUTES_API_PATH = '/api/v1/routes';

/** The vehicles of the contract, in the order the api lists their prices. */
export const vehicleTypes = ['seat-4', 'seat-7'] as const;
export type VehicleType = (typeof vehicleTypes)[number];

/** The longest slug of a route (`app.route_translations.slug`). */
export const ROUTE_SLUG_MAX_LENGTH = 100;

/** Lowercase words of letters and digits, joined by single hyphens. */
const ROUTE_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The key of an image: 32 lowercase hex digits, served at `/media/{key}.jpg`. */
const IMAGE_KEY_PATTERN = /^[0-9a-f]{32}$/;

/** Whether a value has the format of a route slug, at most 100 characters; the api answers 400 to any other. */
export function isRouteSlug(value: string): boolean {
  return value.length <= ROUTE_SLUG_MAX_LENGTH && ROUTE_SLUG_PATTERN.test(value);
}

export interface ImageRef {
  /** 32 lowercase hex digits; the web serves it at `/media/{key}.jpg`. */
  readonly key: string;
  /** Pixels of the normalized image, at most 2048. */
  readonly width: number;
  readonly height: number;
}

export interface RoutePrice {
  readonly vehicleType: VehicleType;
  /** A whole number of VND. */
  readonly vnd: number;
}

export interface PlaceRef {
  readonly id: string;
  /** The name in the language of the request. */
  readonly name: string;
  /** The English name, for the summary line of the message (AC2). */
  readonly nameEn: string;
  readonly isAirport: boolean;
}

export interface LocalizedSlug {
  readonly locale: Locale;
  readonly slug: string;
}

export interface RouteSummary {
  readonly id: string;
  /** The current slug in the language of the request. */
  readonly slug: string;
  /** The name of the route: the H1, and the text of the link of the other direction. */
  readonly name: string;
  readonly origin: PlaceRef;
  readonly destination: PlaceRef;
  readonly distanceKm: number;
  readonly durationMinutes: number;
  /** At least one, in the order of the vehicle types. */
  readonly prices: readonly RoutePrice[];
  readonly coverImage: ImageRef | null;
  /** Every published translation, the one of the request included, in the order of the languages. */
  readonly alternates: readonly LocalizedSlug[];
}

export interface RouteListResponse {
  readonly locale: Locale;
  /** `null` when the admin has set no exchange rate: the web shows VND only (AC25). */
  readonly vndPerUsd: number | null;
  /** The languages with at least one visible route: the hreflang of the list (AC14) and the sitemap (AC29). */
  readonly localesWithRoutes: readonly Locale[];
  /** The visible routes in this language, in the order of the admin. */
  readonly routes: readonly RouteSummary[];
}

export interface RouteStop {
  /** The id of the place. */
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly image: ImageRef | null;
}

export interface AirportPickup {
  readonly whereDriverWaits: string;
  readonly howLongWeWait: string;
  readonly ifFlightIsLate: string;
}

export interface RouteDetail extends RouteSummary {
  readonly seoTitle: string;
  readonly seoDescription: string;
  /** Plain text; a blank line separates paragraphs. */
  readonly intro: string | null;
  readonly included: readonly string[];
  readonly excluded: readonly string[];
  /** In the order of the trip. */
  readonly stops: readonly RouteStop[];
  /** When the origin is an airport and the three parts exist in this language. */
  readonly airportPickup: AirportPickup | null;
}

export interface RouteDetailResponse {
  readonly locale: Locale;
  readonly vndPerUsd: number | null;
  /** A `route.slug` other than the slug of the URL means an old slug: the page redirects with 308 (AC30). */
  readonly route: RouteDetail;
}

const positiveInteger = z.number().int().positive();
const localeSchema = z.enum(locales);
const slugSchema = z.string().refine(isRouteSlug);

/** An image of the contract; the day trips of Epic PCAR-104 reuse it. */
export const imageRefSchema = z.object({
  key: z.string().regex(IMAGE_KEY_PATTERN),
  width: positiveInteger,
  height: positiveInteger,
});

/** The price of one car; the day trips of Epic PCAR-104 reuse it. */
export const routePriceSchema = z.object({
  vehicleType: z.enum(vehicleTypes),
  vnd: positiveInteger,
});

/** A published version of a page by its slug in that language; the day trips of Epic PCAR-104 reuse it. */
export const localizedSlugSchema = z.object({ locale: localeSchema, slug: slugSchema });

const placeRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameEn: z.string(),
  isAirport: z.boolean(),
});

const routeSummaryShape = {
  id: z.string(),
  slug: slugSchema,
  name: z.string(),
  origin: placeRefSchema,
  destination: placeRefSchema,
  distanceKm: positiveInteger,
  durationMinutes: positiveInteger,
  prices: z.array(routePriceSchema).min(1),
  coverImage: imageRefSchema.nullable(),
  alternates: z.array(localizedSlugSchema),
};

const routeDetailSchema = z.object({
  ...routeSummaryShape,
  seoTitle: z.string(),
  seoDescription: z.string(),
  intro: z.string().nullable(),
  included: z.array(z.string()),
  excluded: z.array(z.string()),
  stops: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      image: imageRefSchema.nullable(),
    }),
  ),
  airportPickup: z
    .object({
      whereDriverWaits: z.string(),
      howLongWeWait: z.string(),
      ifFlightIsLate: z.string(),
    })
    .nullable(),
});

/** The response of `GET /api/v1/routes?locale=`. */
export const routeListResponseSchema: z.ZodType<RouteListResponse, unknown> = z.object({
  locale: localeSchema,
  vndPerUsd: positiveInteger.nullable(),
  localesWithRoutes: z.array(localeSchema),
  routes: z.array(z.object(routeSummaryShape)),
});

/** The response of `GET /api/v1/routes/{slug}?locale=`. */
export const routeDetailResponseSchema: z.ZodType<RouteDetailResponse, unknown> = z.object({
  locale: localeSchema,
  vndPerUsd: positiveInteger.nullable(),
  route: routeDetailSchema,
});
