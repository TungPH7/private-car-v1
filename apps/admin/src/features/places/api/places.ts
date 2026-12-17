import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { z } from 'zod';

import { type ContentLocale } from '@/config/content-locales';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { adminPlacePath, API_ENDPOINTS } from '@/lib/api/endpoints';

// The places of the admin (API Contract "Địa điểm của admin" of docs/specs/PCAR-52/plan.md), with place:manage:
// - GET /api/v1/admin/places: every place, unpaged, with its names in the 6 languages and the number of routes using it;
// - GET /api/v1/admin/places/{placeId}: one place, 404 RESOURCE_NOT_FOUND;
// - POST /api/v1/admin/places: adds a place → 201 AdminPlace; 400 VALIDATION_FAILED;
// - PUT /api/v1/admin/places/{placeId}: saves it with the version the form read → 200 AdminPlace; 400; 404;
//   409 OPTIMISTIC_LOCK_CONFLICT when it was saved elsewhere since.
// zod checks every response at the boundary. DELETE is the Story "Xóa địa điểm".

/** The code of a 409 of PUT: the place was saved somewhere else since the form read it. */
export const OPTIMISTIC_LOCK_CONFLICT = 'OPTIMISTIC_LOCK_CONFLICT';
/** The code of a 409 of DELETE: routes use the place, as their origin, destination or stop (AC37). */
export const PLACE_IN_USE = 'PLACE_IN_USE';
/** The code of a 400 whose `errors` name each wrong field. */
export const VALIDATION_FAILED = 'VALIDATION_FAILED';

const HTTP_BAD_REQUEST = 400;
const HTTP_CONFLICT = 409;

/** The three items of the "Đón sân bay" section of an airport, in the order of its steps on a route page (AC23). */
export const PICKUP_ITEMS = ['whereDriverWaits', 'howLongWeWait', 'ifFlightIsLate'] as const;
export type PickupItem = (typeof PICKUP_ITEMS)[number];

export type AirportPickupInput = Record<PickupItem, string>;

export interface PlaceTranslationInput {
  name: string;
  description: string | null;
  /** The 3 items, or null; the api keeps null for a place that is no airport. */
  airportPickup: AirportPickupInput | null;
}

export interface PlaceInput {
  isAirport: boolean;
  /** An image just uploaded, or the one the place already has; the Story "Ảnh của địa điểm trong admin" sets it. */
  imageId: string | null;
  translations: Record<ContentLocale, PlaceTranslationInput>;
}

export interface UpdatePlaceInput extends PlaceInput {
  version: number;
}

function localized<T extends z.ZodType>(schema: T) {
  return z.object({ en: schema, vi: schema, ko: schema, zh: schema, ja: schema, fr: schema });
}

const airportPickupSchema = z.object({
  whereDriverWaits: z.string(),
  howLongWeWait: z.string(),
  ifFlightIsLate: z.string(),
});

const placeTranslationSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  airportPickup: airportPickupSchema.nullable(),
});

const routeRefSchema = z.object({
  id: z.string(),
  origin: localized(z.string()),
  destination: localized(z.string()),
});

/** A route that uses a place, named by its origin and destination in the 6 languages. */
export type RouteRef = z.infer<typeof routeRefSchema>;

const adminPlaceSchema = z.object({
  id: z.string(),
  isAirport: z.boolean(),
  image: z
    .object({ id: z.string(), key: z.string(), width: z.number().int(), height: z.number().int() })
    .nullable(),
  translations: localized(placeTranslationSchema),
  // The routes with the place as their origin, destination or stop (ADM-ROUT04.18).
  usedByRoutes: z.array(routeRefSchema),
  version: z.number().int(),
  updatedAt: z.string(),
});

export type AdminPlace = z.infer<typeof adminPlaceSchema>;

const adminPlaceListItemSchema = z.object({
  id: z.string(),
  names: localized(z.string()),
  isAirport: z.boolean(),
  routeCount: z.number().int().nonnegative(),
});

export type AdminPlaceListItem = z.infer<typeof adminPlaceListItemSchema>;

const adminPlacesSchema = z
  .object({ places: z.array(adminPlaceListItemSchema) })
  .transform(({ places }) => places);

/** A wrong field of a 400 VALIDATION_FAILED, `field` by the path of the request, such as `translations.ko.name`. */
export interface ApiFieldError {
  field: string;
  rejectedValue: unknown;
}

const validationBodySchema = z.object({
  code: z.literal(VALIDATION_FAILED),
  errors: z.array(z.object({ field: z.string(), rejectedValue: z.unknown() })),
});

const placeInUseBodySchema = z.object({
  code: z.literal(PLACE_IN_USE),
  routes: z.array(routeRefSchema),
});

export const adminPlacesKeys = {
  all: ['admin-places'] as const,
  list: () => [...adminPlacesKeys.all, 'list'] as const,
  detail: (placeId: string) => [...adminPlacesKeys.all, 'detail', placeId] as const,
};

export function getAdminPlaces(): Promise<AdminPlaceListItem[]> {
  return api.get(API_ENDPOINTS.adminPlaces, { schema: adminPlacesSchema });
}

export function getAdminPlace(placeId: string): Promise<AdminPlace> {
  return api.get(adminPlacePath(placeId), { schema: adminPlaceSchema });
}

export function createPlace(input: PlaceInput): Promise<AdminPlace> {
  return api.post(API_ENDPOINTS.adminPlaces, input, { schema: adminPlaceSchema });
}

export function updatePlace(placeId: string, input: UpdatePlaceInput): Promise<AdminPlace> {
  return api.put(adminPlacePath(placeId), input, { schema: adminPlaceSchema });
}

export function deletePlace(placeId: string): Promise<void> {
  return api.delete<void>(adminPlacePath(placeId));
}

/** Whether a failed save was refused because the place was saved elsewhere since the form read it. */
export function isPlaceConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

/** The wrong fields of a 400 VALIDATION_FAILED, or null for any other failure. */
export function validationErrorsOf(error: unknown): ApiFieldError[] | null {
  if (!isApiError(error) || error.status !== HTTP_BAD_REQUEST) return null;
  const body = validationBodySchema.safeParse(error.details);
  return body.success ? body.data.errors : null;
}

/** The routes that kept a place from being deleted, from a 409 PLACE_IN_USE, or null for any other failure. */
export function routesUsingPlaceOf(error: unknown): RouteRef[] | null {
  if (!isApiError(error) || error.status !== HTTP_CONFLICT) return null;
  const body = placeInUseBodySchema.safeParse(error.details);
  return body.success ? body.data.routes : null;
}

export function adminPlacesQueryOptions() {
  return queryOptions({
    queryKey: adminPlacesKeys.list(),
    queryFn: getAdminPlaces,
    // The page shows its own message when the list does not load.
    meta: { skipGlobalError: true },
  });
}

export function useAdminPlaces() {
  return useQuery(adminPlacesQueryOptions());
}

export function adminPlaceQueryOptions(placeId: string) {
  return queryOptions({
    queryKey: adminPlacesKeys.detail(placeId),
    queryFn: () => getAdminPlace(placeId),
    meta: { skipGlobalError: true },
  });
}

/** One place, or nothing while `placeId` is null, the form of a new place. */
export function useAdminPlace(placeId: string | null) {
  return useQuery({
    ...adminPlaceQueryOptions(placeId ?? ''),
    enabled: placeId !== null,
    // The form owns what the admin types: a refetch on focus would not change it, so it is not worth the request.
    refetchOnWindowFocus: false,
  });
}

export interface SavePlaceVariables {
  /** The place to save, or null to add a new one. */
  placeId: string | null;
  input: PlaceInput;
  /** The version the form read; ignored for a new place. */
  version: number;
}

function savePlace({ placeId, input, version }: SavePlaceVariables): Promise<AdminPlace> {
  return placeId === null ? createPlace(input) : updatePlace(placeId, { ...input, version });
}

/** Adds or saves a place (ADM-ROUT04.16). Once saved, the cache holds the place as the api returned it, and the list reloads. */
export function useSavePlace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: savePlace,
    // The form shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: (place) => {
      queryClient.setQueryData(adminPlacesKeys.detail(place.id), place);
      void queryClient.invalidateQueries({ queryKey: adminPlacesKeys.list() });
    },
  });
}

/** Drops a deleted place from the cache, so a way back to its URL loads it and finds it gone. */
export function forgetAdminPlace(queryClient: QueryClient, placeId: string): void {
  queryClient.removeQueries({ queryKey: adminPlacesKeys.detail(placeId) });
}

/**
 * Deletes a place (ADM-ROUT04.17). Once deleted, the list reloads. The page of the place forgets it once it closes
 * (forgetAdminPlace): forgotten while the page still shows it, as while the chunk of Places loads, its query would
 * load it again, and the api would answer 404.
 */
export function useDeletePlace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePlace,
    // The delete area shows its own message of a failed delete, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminPlacesKeys.list() });
    },
  });
}
