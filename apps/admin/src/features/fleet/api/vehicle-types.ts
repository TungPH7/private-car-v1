import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { type ContentLocale } from '@/config/content-locales';
import { OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import { VEHICLE_TYPES, type VehicleType } from '@/features/routes/api/routes';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { adminVehicleTypePath, API_ENDPOINTS } from '@/lib/api/endpoints';

// The vehicle types of the admin (API Contract "Loại xe của admin" of docs/specs/PCAR-154/plan.md), with fleet:manage:
// - GET /api/v1/admin/vehicle-types: the two vehicle types, in the order of the web;
// - GET /api/v1/admin/vehicle-types/{code}: one of them; 404 RESOURCE_NOT_FOUND;
// - PUT /api/v1/admin/vehicle-types/{code}: saves the image, the model in the 6 languages, the bags and the amenities at
//   once, or nothing, with the version the form read → 200 AdminVehicleType; 400 VALIDATION_FAILED with each wrong
//   field; 404; 409 OPTIMISTIC_LOCK_CONFLICT when it was saved elsewhere since.
// zod checks every response at the boundary.

const HTTP_CONFLICT = 409;

/** The amenities a car can have, in the order the web and the form list them. */
export const AMENITIES = [
  'air-conditioning',
  'bottled-water',
  'phone-charger',
  'wifi',
  'child-seat',
] as const;
export type Amenity = (typeof AMENITIES)[number];

export function isVehicleType(value: string | undefined): value is VehicleType {
  return (VEHICLE_TYPES as readonly (string | undefined)[]).includes(value);
}

/** Null: this language has no model, and the web shows the English one. */
const modelSchema = z.string().nullable();

const adminVehicleTypeSchema = z.object({
  code: z.enum(VEHICLE_TYPES),
  seats: z.number().int(),
  passengers: z.number().int(),
  image: z
    .object({ id: z.string(), key: z.string(), width: z.number().int(), height: z.number().int() })
    .nullable(),
  models: z.object({
    en: modelSchema,
    vi: modelSchema,
    ko: modelSchema,
    zh: modelSchema,
    ja: modelSchema,
    fr: modelSchema,
  }),
  /** The numbers of bags and savedAt are null while nobody has saved the vehicle type. */
  largeSuitcases: z.number().int().nullable(),
  smallBags: z.number().int().nullable(),
  amenities: z.array(z.enum(AMENITIES)),
  version: z.number().int(),
  savedAt: z.string().nullable(),
});
export type AdminVehicleType = z.infer<typeof adminVehicleTypeSchema>;

const adminVehicleTypeListSchema = z.object({ vehicleTypes: z.array(adminVehicleTypeSchema) });
export type AdminVehicleTypeList = z.infer<typeof adminVehicleTypeListSchema>;

export interface UpdateVehicleTypeInput {
  /** An image just uploaded, or the one the vehicle type has; null for none. */
  imageId: string | null;
  /** Every language: the api refuses a save that leaves one out, so none is deleted by mistake. */
  models: Record<ContentLocale, string | null>;
  largeSuitcases: number;
  smallBags: number;
  amenities: Amenity[];
  version: number;
}

export const vehicleTypesKeys = {
  all: ['vehicle-types'] as const,
  list: () => [...vehicleTypesKeys.all, 'list'] as const,
  detail: (code: VehicleType) => [...vehicleTypesKeys.all, 'detail', code] as const,
};

export function getVehicleTypes(): Promise<AdminVehicleTypeList> {
  return api.get(API_ENDPOINTS.adminVehicleTypes, { schema: adminVehicleTypeListSchema });
}

export function getVehicleType(code: VehicleType): Promise<AdminVehicleType> {
  return api.get(adminVehicleTypePath(code), { schema: adminVehicleTypeSchema });
}

export function saveVehicleType(
  code: VehicleType,
  input: UpdateVehicleTypeInput,
): Promise<AdminVehicleType> {
  return api.put(adminVehicleTypePath(code), input, { schema: adminVehicleTypeSchema });
}

/** Whether a failed save was refused because the vehicle type was saved elsewhere since the form read it (NFR7). */
export function isVehicleTypeConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

export function vehicleTypesQueryOptions() {
  return queryOptions({
    queryKey: vehicleTypesKeys.list(),
    queryFn: getVehicleTypes,
    // The page shows its own message when the list does not load.
    meta: { skipGlobalError: true },
  });
}

export function useVehicleTypes() {
  return useQuery(vehicleTypesQueryOptions());
}

export function vehicleTypeQueryOptions(code: VehicleType) {
  return queryOptions({
    queryKey: vehicleTypesKeys.detail(code),
    queryFn: () => getVehicleType(code),
    meta: { skipGlobalError: true },
    // The form takes the vehicle type once, when it opens, and owns what the admin types from then on: every visit reads
    // it again, and a refetch while it is open would change nothing.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useVehicleType(code: VehicleType) {
  return useQuery(vehicleTypeQueryOptions(code));
}

/** Saves a vehicle type (ADM-FLT02.6); the form then takes the answer, and the list loads again. */
export function useSaveVehicleType(code: VehicleType) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateVehicleTypeInput) => saveVehicleType(code, input),
    // The form shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vehicleTypesKeys.list() });
    },
  });
}
