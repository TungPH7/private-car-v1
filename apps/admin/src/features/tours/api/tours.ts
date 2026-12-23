import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { type ContentLocale, isContentLocale } from '@/config/content-locales';
import { env } from '@/config/env';
import { VEHICLE_TYPES } from '@/features/routes/api/routes';
import { arrange } from '@/hooks/use-ordered-list';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { API_ENDPOINTS, mediaPath } from '@/lib/api/endpoints';

// The tours of the admin (API Contract "Tour của admin" of docs/specs/PCAR-104/plan.md), with tour:manage:
// - GET /api/v1/admin/tours: every tour, hidden ones included, by position, which is their order on the web;
// - PUT /api/v1/admin/tour-order: the new order, every tour once → 204. 409 TOUR_ORDER_STALE when the tours sent differ
//   from those saved, such as a tour just added in another tab.
// zod checks every response at the boundary.

/** The code of a 409 of PUT /tour-order: the list on screen is no longer every tour. */
export const TOUR_ORDER_STALE = 'TOUR_ORDER_STALE';

const HTTP_CONFLICT = 409;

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
  prices: z.array(z.object({ vehicleType: z.enum(VEHICLE_TYPES), vnd: z.number().int() })),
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

export const adminToursKeys = {
  /** The list of the tours, and the prefix of every query of a tour. */
  all: ['admin-tours'] as const,
};

export function getAdminTours(): Promise<AdminTourListItem[]> {
  return api.get(API_ENDPOINTS.adminTours, { schema: adminToursSchema });
}

export async function saveTourOrder(tourIds: readonly string[]): Promise<void> {
  await api.put(API_ENDPOINTS.tourOrder, { tourIds });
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
