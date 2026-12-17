import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { type ContentLocale, isContentLocale } from '@/config/content-locales';
import { env } from '@/config/env';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { API_ENDPOINTS, mediaPath } from '@/lib/api/endpoints';

// The routes of the admin (API Contract "Tuyến của admin" of docs/specs/PCAR-52/plan.md), with route:manage:
// - GET /api/v1/admin/routes: every route, hidden ones included, by position, which is their order on the web;
// - PUT /api/v1/admin/route-order: the new order, every route once → 204. 409 ROUTE_ORDER_STALE when the routes sent
//   differ from those saved, such as a route just added in another tab.
// zod checks the list at the boundary. The form of one route (GET one, POST, PUT) is the Story "Thêm và sửa tuyến".

/** The types of car of the web, as the api names them (`VehicleType`). */
export const VEHICLE_TYPE = {
  seat4: 'seat-4',
  seat7: 'seat-7',
} as const;

export type VehicleType = (typeof VEHICLE_TYPE)[keyof typeof VEHICLE_TYPE];

/** The code of a 409 of PUT /route-order: the list on screen is no longer every route. */
export const ROUTE_ORDER_STALE = 'ROUTE_ORDER_STALE';

const HTTP_CONFLICT = 409;

const localizedNameSchema = z.object({
  en: z.string(),
  vi: z.string(),
  ko: z.string(),
  zh: z.string(),
  ja: z.string(),
  fr: z.string(),
});

const adminRouteListItemSchema = z.object({
  id: z.string(),
  position: z.number().int(),
  origin: localizedNameSchema,
  destination: localizedNameSchema,
  // ADM-ROUT01.8: "120 km · 3 giờ" under the name of the route.
  distanceKm: z.number().int().nonnegative(),
  durationMinutes: z.number().int().nonnegative(),
  prices: z.array(
    z.object({
      vehicleType: z.enum([VEHICLE_TYPE.seat4, VEHICLE_TYPE.seat7]),
      vnd: z.number().int(),
    }),
  ),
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

export type AdminRouteListItem = z.infer<typeof adminRouteListItemSchema>;

const adminRoutesSchema = z
  .object({ routes: z.array(adminRouteListItemSchema) })
  .transform(({ routes }) => routes.sort((first, second) => first.position - second.position));

export const adminRoutesKeys = {
  all: ['admin-routes'] as const,
};

export function getAdminRoutes(): Promise<AdminRouteListItem[]> {
  return api.get(API_ENDPOINTS.adminRoutes, { schema: adminRoutesSchema });
}

export async function saveRouteOrder(routeIds: readonly string[]): Promise<void> {
  await api.put(API_ENDPOINTS.routeOrder, { routeIds });
}

/** Whether a failed save of the order was refused because the list is stale: reload it, then order it again. */
export function isRouteOrderStale(error: unknown): boolean {
  return isApiError(error) && error.status === HTTP_CONFLICT && error.code === ROUTE_ORDER_STALE;
}

export function adminRoutesQueryOptions() {
  return queryOptions({
    queryKey: adminRoutesKeys.all,
    queryFn: getAdminRoutes,
    // The page shows its own message when the list does not load.
    meta: { skipGlobalError: true },
  });
}

export function useAdminRoutes() {
  return useQuery(adminRoutesQueryOptions());
}

/** The routes of `routes` in the order of `routeIds`, numbered from 1 as the api numbers them once saved. */
function inOrder(routes: readonly AdminRouteListItem[], routeIds: readonly string[]) {
  const byId = new Map(routes.map((route) => [route.id, route]));
  return routeIds.flatMap((id, index) => {
    const route = byId.get(id);
    return route ? [{ ...route, position: index + 1 }] : [];
  });
}

/** Saves the order of the routes (ADM-ROUT01.12); once saved, the cached list takes it. A refusal leaves it as it was. */
export function useSaveRouteOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveRouteOrder,
    // The page shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: (_nothing, routeIds) => {
      queryClient.setQueryData<AdminRouteListItem[]>(adminRoutesKeys.all, (routes) =>
        routes ? inOrder(routes, routeIds) : routes,
      );
    },
  });
}
