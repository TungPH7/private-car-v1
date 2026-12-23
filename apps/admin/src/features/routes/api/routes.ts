import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { type ContentLocale, isContentLocale } from '@/config/content-locales';
import { env } from '@/config/env';
import { forgetPlaceUses, OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { adminRoutePath, API_ENDPOINTS, mediaPath } from '@/lib/api/endpoints';

// The routes of the admin (API Contract "Tuyến của admin" of docs/specs/PCAR-52/plan.md), with route:manage:
// - GET /api/v1/admin/routes: every route, hidden ones included, by position, which is their order on the web;
// - PUT /api/v1/admin/route-order: the new order, every route once → 204. 409 ROUTE_ORDER_STALE when the routes sent
//   differ from those saved, such as a route just added in another tab;
// - GET /api/v1/admin/routes/{routeId}: one route as its form reads it, its 6 translations included → 200 AdminRoute;
//   404 RESOURCE_NOT_FOUND;
// - POST /api/v1/admin/routes: adds a route, last on the web → 201 AdminRoute; 400 VALIDATION_FAILED; 409
//   ROUTE_SLUG_TAKEN;
// - PUT /api/v1/admin/routes/{routeId}: saves it with the version the form read → 200 AdminRoute; 400; 404; 409
//   ROUTE_SLUG_TAKEN; 409 OPTIMISTIC_LOCK_CONFLICT when it was saved elsewhere since.
// One save sends the route and its 6 translations at once, and the api saves all of them or nothing (NFR17). zod checks
// every response at the boundary.

/** The types of car of the web, as the api names them (`VehicleType`), in the order of the form and of the web. */
export const VEHICLE_TYPE = {
  seat4: 'seat-4',
  seat7: 'seat-7',
} as const;

export type VehicleType = (typeof VEHICLE_TYPE)[keyof typeof VEHICLE_TYPE];

export const VEHICLE_TYPES = [VEHICLE_TYPE.seat4, VEHICLE_TYPE.seat7] as const;

/** The state of a translation: only a Published one is on the web (ADM-ROUT02.17). */
export const TRANSLATION_STATUS = {
  draft: 'DRAFT',
  published: 'PUBLISHED',
} as const;

export type TranslationStatus = (typeof TRANSLATION_STATUS)[keyof typeof TRANSLATION_STATUS];

/** The code of a 409 of PUT /route-order: the list on screen is no longer every route. */
export const ROUTE_ORDER_STALE = 'ROUTE_ORDER_STALE';
/** The code of a 409 of POST and PUT: another route uses the slug in that language, named by `locale` and `slug`. */
export const ROUTE_SLUG_TAKEN = 'ROUTE_SLUG_TAKEN';

const HTTP_CONFLICT = 409;

export interface RoutePrice {
  vehicleType: VehicleType;
  vnd: number;
}

export interface RouteTranslationInput {
  status: TranslationStatus;
  /** At most 100, ^[a-z0-9]+(-[a-z0-9]+)*$; required when Published, as name, seoTitle and seoDescription are. */
  slug: string | null;
  name: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  intro: string | null;
  /** At most 30 lines of at most 200 characters, no empty line. */
  included: string[];
  excluded: string[];
}

export interface RouteInput {
  originPlaceId: string;
  /** Not the origin. */
  destinationPlaceId: string;
  /** A whole number of 1 to 2,000. */
  distanceKm: number;
  /** A whole number of 1 to 2,880. */
  durationMinutes: number;
  /** At most one per car, each a whole number of 1,000 to 100,000,000 dong; at least one when the route is visible. */
  prices: RoutePrice[];
  /** A new route is hidden (AC40). */
  isVisible: boolean;
  /** The image just uploaded, or the cover the route already has; null for none. */
  coverImageId: string | null;
  /** At most 20, in the order of the trip. */
  stopPlaceIds: string[];
  /** Always the 6 languages, so a save never drops the text of a tab not in view. */
  translations: Record<ContentLocale, RouteTranslationInput>;
}

export interface UpdateRouteInput extends RouteInput {
  version: number;
}

function localized<T extends z.ZodType>(schema: T) {
  return z.object({ en: schema, vi: schema, ko: schema, zh: schema, ja: schema, fr: schema });
}

/** A price as the api sends it; a tour has the same (PCAR-104). */
export const routePriceSchema = z.object({
  vehicleType: z.enum(VEHICLE_TYPES),
  vnd: z.number().int(),
});

/** A translation as the form reads it; a tour has the same (PCAR-104). */
export const adminRouteTranslationSchema = z.object({
  status: z.enum([TRANSLATION_STATUS.draft, TRANSLATION_STATUS.published]),
  slug: z.string().nullable(),
  name: z.string().nullable(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  intro: z.string().nullable(),
  included: z.array(z.string()),
  excluded: z.array(z.string()),
  // The first time the translation was published, kept when it goes back to Draft; null when it never was.
  publishedAt: z.string().nullable(),
});

export type AdminRouteTranslation = z.infer<typeof adminRouteTranslationSchema>;

const adminRouteSchema = z.object({
  id: z.string(),
  position: z.number().int(),
  originPlaceId: z.string(),
  destinationPlaceId: z.string(),
  distanceKm: z.number().int(),
  durationMinutes: z.number().int(),
  prices: z.array(routePriceSchema),
  isVisible: z.boolean(),
  stopPlaceIds: z.array(z.string()),
  coverImage: z
    .object({
      id: z.string(),
      key: z.string().regex(/^[0-9a-f]{32}$/),
      width: z.number().int(),
      height: z.number().int(),
    })
    .nullable(),
  translations: localized(adminRouteTranslationSchema),
  version: z.number().int(),
  updatedAt: z.string(),
});

export type AdminRoute = z.infer<typeof adminRouteSchema>;

const slugTakenSchema = z.object({
  code: z.literal(ROUTE_SLUG_TAKEN),
  locale: z.string(),
  slug: z.string(),
});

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

export type AdminRouteListItem = z.infer<typeof adminRouteListItemSchema>;

const adminRoutesSchema = z
  .object({ routes: z.array(adminRouteListItemSchema) })
  .transform(({ routes }) => routes.sort((first, second) => first.position - second.position));

export const adminRoutesKeys = {
  /** The list of the routes, and the prefix of every query of a route. */
  all: ['admin-routes'] as const,
  detail: (routeId: string) => [...adminRoutesKeys.all, 'detail', routeId] as const,
};

export function getAdminRoutes(): Promise<AdminRouteListItem[]> {
  return api.get(API_ENDPOINTS.adminRoutes, { schema: adminRoutesSchema });
}

export async function saveRouteOrder(routeIds: readonly string[]): Promise<void> {
  await api.put(API_ENDPOINTS.routeOrder, { routeIds });
}

export function getAdminRoute(routeId: string): Promise<AdminRoute> {
  return api.get(adminRoutePath(routeId), { schema: adminRouteSchema });
}

export function createRoute(input: RouteInput): Promise<AdminRoute> {
  return api.post(API_ENDPOINTS.adminRoutes, input, { schema: adminRouteSchema });
}

export function updateRoute(routeId: string, input: UpdateRouteInput): Promise<AdminRoute> {
  return api.put(adminRoutePath(routeId), input, { schema: adminRouteSchema });
}

/** Whether a failed save was refused because the route was saved elsewhere since the form read it (NFR10). */
export function isRouteConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

/** The language and the slug of a 409 ROUTE_SLUG_TAKEN, or null for any other failure. */
export function slugTakenOf(error: unknown): { locale: string; slug: string } | null {
  if (!isApiError(error) || error.status !== HTTP_CONFLICT) return null;
  const body = slugTakenSchema.safeParse(error.details);
  return body.success ? { locale: body.data.locale, slug: body.data.slug } : null;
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

export function adminRouteQueryOptions(routeId: string) {
  return queryOptions({
    queryKey: adminRoutesKeys.detail(routeId),
    queryFn: () => getAdminRoute(routeId),
    // The page shows its own message when the route does not load.
    meta: { skipGlobalError: true },
  });
}

/** One route, or nothing while `routeId` is null, the form of a new route. */
export function useAdminRoute(routeId: string | null) {
  return useQuery({
    ...adminRouteQueryOptions(routeId ?? ''),
    enabled: routeId !== null,
    // The form owns what the admin types: a refetch on focus would not change it, so it is not worth the request.
    refetchOnWindowFocus: false,
  });
}

export interface SaveRouteVariables {
  /** The route to save, or null to add a new one. */
  routeId: string | null;
  input: RouteInput;
  /** The version the form read; ignored for a new route. */
  version: number;
}

function saveRoute({ routeId, input, version }: SaveRouteVariables): Promise<AdminRoute> {
  return routeId === null ? createRoute(input) : updateRoute(routeId, { ...input, version });
}

/**
 * Adds or saves a route (ADM-ROUT02.25). Once saved, the cache holds the route as the api returned it, and the list of
 * the Routes page loads again the next time it shows.
 */
export function useSaveRoute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveRoute,
    // The form shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: (route) => {
      queryClient.setQueryData(adminRoutesKeys.detail(route.id), route);
      void queryClient.invalidateQueries({ queryKey: adminRoutesKeys.all, exact: true });
      forgetPlaceUses(queryClient);
    },
  });
}
