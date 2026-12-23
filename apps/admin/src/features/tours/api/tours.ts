import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import { env } from '@/config/env';
import { forgetPlaceUses, OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import {
  adminRouteTranslationSchema,
  type RoutePrice,
  routePriceSchema,
  type RouteTranslationInput,
} from '@/features/routes/api/routes';
import { arrange } from '@/hooks/use-ordered-list';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { adminTourPath, API_ENDPOINTS, mediaPath } from '@/lib/api/endpoints';

// The tours of the admin (API Contract "Tour của admin" of docs/specs/PCAR-104/plan.md), with tour:manage:
// - GET /api/v1/admin/tours: every tour, hidden ones included, by position, which is their order on the web;
// - PUT /api/v1/admin/tour-order: the new order, every tour once → 204. 409 TOUR_ORDER_STALE when the tours sent differ
//   from those saved, such as a tour just added in another tab;
// - GET /api/v1/admin/tours/{tourId}: one tour as its form reads it, its itinerary and its 6 translations included → 200
//   AdminTour; 404 RESOURCE_NOT_FOUND;
// - POST /api/v1/admin/tours: adds a tour, last on the web → 201 AdminTour; 400 VALIDATION_FAILED; 409 TOUR_SLUG_TAKEN;
// - PUT /api/v1/admin/tours/{tourId}: saves it with the version the form read → 200 AdminTour; 400; 404; 409
//   TOUR_SLUG_TAKEN; 409 OPTIMISTIC_LOCK_CONFLICT when it was saved elsewhere since. One save may raise the version by
//   more than 1, so the next one sends the version of this answer.
// One save sends the tour, its whole itinerary and its 6 translations at once, and the api saves all of them or nothing
// (NFR15). Its prices and its translations are those of a route. zod checks every response at the boundary.

/** The code of a 409 of PUT /tour-order: the list on screen is no longer every tour. */
export const TOUR_ORDER_STALE = 'TOUR_ORDER_STALE';
/** The code of a 409 of POST and PUT: another tour uses the slug in that language, named by `locale` and `slug`. */
export const TOUR_SLUG_TAKEN = 'TOUR_SLUG_TAKEN';

/** What a line of the itinerary is: a place, or a free text such as "Lunch", in each language (ADM-TRIP02.14). */
export const ITINERARY_KIND = {
  place: 'PLACE',
  text: 'TEXT',
} as const;

export type ItineraryKind = (typeof ITINERARY_KIND)[keyof typeof ITINERARY_KIND];

const HTTP_CONFLICT = 409;

/** `time` is "HH:mm" or null; a free text has at least one language, at most 120 characters in each. */
export type ItineraryItemInput =
  | { kind: typeof ITINERARY_KIND.place; time: string | null; placeId: string }
  | {
      kind: typeof ITINERARY_KIND.text;
      time: string | null;
      texts: Partial<Record<ContentLocale, string>>;
    };

export interface TourInput {
  startPlaceId: string;
  /** A whole number of 1 to 1,440. */
  durationMinutes: number;
  /** At most one per car, each a whole number of 1,000 to 100,000,000 dong; at least one when the tour is visible. */
  prices: RoutePrice[];
  /** A new tour is hidden (AC15). */
  isVisible: boolean;
  /** The image just uploaded, or the cover the tour already has; null for none. */
  coverImageId: string | null;
  /** At most 20 lines, in the order of the day. */
  itinerary: ItineraryItemInput[];
  /** Always the 6 languages, so a save never drops the text of a tab not in view. */
  translations: Record<ContentLocale, RouteTranslationInput>;
}

export interface UpdateTourInput extends TourInput {
  version: number;
}

function localized<T extends z.ZodType>(schema: T) {
  return z.object({ en: schema, vi: schema, ko: schema, zh: schema, ja: schema, fr: schema });
}

const adminTourListItemSchema = z.object({
  id: z.string(),
  position: z.number().int(),
  // null in a language with no name yet; model/tour-name.ts picks the name to show.
  names: localized(z.string().nullable()),
  startPlace: localized(z.string()),
  durationMinutes: z.number().int().nonnegative(),
  prices: z.array(routePriceSchema),
  isVisible: z.boolean(),
  // A language the admin does not know is left out rather than refusing the whole list.
  publishedLocales: z
    .array(z.string())
    .transform((codes) => codes.filter((code): code is ContentLocale => isContentLocale(code))),
  coverImage: z
    .object({
      key: z.string().regex(/^[0-9a-f]{32}$/),
      width: z.number().int(),
      height: z.number().int(),
    })
    // The admin shows the cover through its own /api, which reaches GET /api/v1/media/{key}.jpg of the api.
    .transform((image) => ({ ...image, url: `${env.apiUrl}${mediaPath(image.key)}` }))
    .nullable(),
});

export type AdminTourListItem = z.infer<typeof adminTourListItemSchema>;

const adminToursSchema = z
  .object({ tours: z.array(adminTourListItemSchema) })
  .transform(({ tours }) => tours.sort((first, second) => first.position - second.position));

const itineraryItemSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(ITINERARY_KIND.place),
    time: z.string().nullable(),
    placeId: z.string(),
  }),
  z.object({
    kind: z.literal(ITINERARY_KIND.text),
    time: z.string().nullable(),
    // Only the languages that have a text.
    texts: z.partialRecord(z.enum(CONTENT_LOCALES), z.string()),
  }),
]);

const adminTourSchema = z.object({
  id: z.string(),
  position: z.number().int(),
  startPlaceId: z.string(),
  durationMinutes: z.number().int(),
  prices: z.array(routePriceSchema),
  isVisible: z.boolean(),
  coverImage: z
    .object({
      id: z.string(),
      key: z.string().regex(/^[0-9a-f]{32}$/),
      width: z.number().int(),
      height: z.number().int(),
    })
    .nullable(),
  itinerary: z.array(itineraryItemSchema),
  translations: localized(adminRouteTranslationSchema),
  version: z.number().int(),
  updatedAt: z.string(),
});

export type AdminTour = z.infer<typeof adminTourSchema>;

const slugTakenSchema = z.object({
  code: z.literal(TOUR_SLUG_TAKEN),
  locale: z.string(),
  slug: z.string(),
});

export const adminToursKeys = {
  /** The list of the tours, and the prefix of every query of a tour. */
  all: ['admin-tours'] as const,
  detail: (tourId: string) => [...adminToursKeys.all, 'detail', tourId] as const,
};

export function getAdminTours(): Promise<AdminTourListItem[]> {
  return api.get(API_ENDPOINTS.adminTours, { schema: adminToursSchema });
}

export async function saveTourOrder(tourIds: readonly string[]): Promise<void> {
  await api.put(API_ENDPOINTS.tourOrder, { tourIds });
}

export function getAdminTour(tourId: string): Promise<AdminTour> {
  return api.get(adminTourPath(tourId), { schema: adminTourSchema });
}

export function createTour(input: TourInput): Promise<AdminTour> {
  return api.post(API_ENDPOINTS.adminTours, input, { schema: adminTourSchema });
}

export function updateTour(tourId: string, input: UpdateTourInput): Promise<AdminTour> {
  return api.put(adminTourPath(tourId), input, { schema: adminTourSchema });
}

/** Whether a failed save was refused because the tour was saved elsewhere since the form read it (NFR9). */
export function isTourConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

/** The language and the slug of a 409 TOUR_SLUG_TAKEN, or null for any other failure. */
export function tourSlugTakenOf(error: unknown): { locale: string; slug: string } | null {
  if (!isApiError(error) || error.status !== HTTP_CONFLICT) return null;
  const body = slugTakenSchema.safeParse(error.details);
  return body.success ? { locale: body.data.locale, slug: body.data.slug } : null;
}

/** Whether a failed save of the order was refused because the list is stale: reload it, then order it again. */
export function isTourOrderStale(error: unknown): boolean {
  return isApiError(error) && error.status === HTTP_CONFLICT && error.code === TOUR_ORDER_STALE;
}

export function adminToursQueryOptions() {
  return queryOptions({
    queryKey: adminToursKeys.all,
    queryFn: getAdminTours,
    // The page shows its own message when the list does not load.
    meta: { skipGlobalError: true },
  });
}

export function useAdminTours() {
  return useQuery(adminToursQueryOptions());
}

/**
 * Saves the order of the tours (ADM-TRIP01.12); once saved, the cached list takes it, numbered from 1 as the api
 * numbers it. A refusal leaves it as it was.
 */
export function useSaveTourOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveTourOrder,
    // The page shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: (_nothing, tourIds) => {
      queryClient.setQueryData<AdminTourListItem[]>(adminToursKeys.all, (tours) =>
        tours
          ? arrange(tours, tourIds).map((tour, index) => ({ ...tour, position: index + 1 }))
          : tours,
      );
    },
  });
}

export function adminTourQueryOptions(tourId: string) {
  return queryOptions({
    queryKey: adminToursKeys.detail(tourId),
    queryFn: () => getAdminTour(tourId),
    // The page shows its own message when the tour does not load.
    meta: { skipGlobalError: true },
  });
}

/** One tour, or nothing while `tourId` is null, the form of a new tour. */
export function useAdminTour(tourId: string | null) {
  return useQuery({
    ...adminTourQueryOptions(tourId ?? ''),
    enabled: tourId !== null,
    // The form owns what the admin types: a refetch on focus would not change it, so it is not worth the request.
    refetchOnWindowFocus: false,
  });
}

export interface SaveTourVariables {
  /** The tour to save, or null to add a new one. */
  tourId: string | null;
  input: TourInput;
  /** The version the form read; ignored for a new tour. */
  version: number;
}

function saveTour({ tourId, input, version }: SaveTourVariables): Promise<AdminTour> {
  return tourId === null ? createTour(input) : updateTour(tourId, { ...input, version });
}

/**
 * Adds or saves a tour (ADM-TRIP02.25). Once saved, the cache holds the tour as the api returned it, its new version
 * included, and the list of the Day trips page loads again the next time it shows.
 */
export function useSaveTour() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveTour,
    // The form shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: (tour) => {
      queryClient.setQueryData(adminToursKeys.detail(tour.id), tour);
      void queryClient.invalidateQueries({ queryKey: adminToursKeys.all, exact: true });
      forgetPlaceUses(queryClient);
    },
  });
}
