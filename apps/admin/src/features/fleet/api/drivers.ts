import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { CONTENT_LOCALES, type ContentLocale } from '@/config/content-locales';
import { OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { adminDriverPath, adminDriverPhotoPath, API_ENDPOINTS } from '@/lib/api/endpoints';

// The drivers of the admin (API Contract "Tài xế của admin" and "Ảnh chân dung" of docs/specs/PCAR-154/plan.md), with
// fleet:manage:
// - GET /api/v1/admin/drivers: every driver, hidden ones included, in the order of the web;
// - GET /api/v1/admin/drivers/{id}: one of them; 404 RESOURCE_NOT_FOUND;
// - POST /api/v1/admin/drivers: adds one at the end of the list → 201 AdminDriver; 400 VALIDATION_FAILED;
// - PUT /api/v1/admin/drivers/{id}: saves the photo, the details, the consent and the 6 languages at once, or nothing,
//   with the version the form read → 200 AdminDriver; 400 with each wrong field; 404; 409 OPTIMISTIC_LOCK_CONFLICT when
//   it was saved elsewhere since;
// - GET /api/v1/admin/driver-photos/{key}-small.jpg: a portrait, that of a hidden driver too. It needs the token, so an
//   <img> cannot read it by itself (components/driver-photo.tsx).
// No driver is deleted: there is no DELETE. zod checks every response at the boundary.

const HTTP_CONFLICT = 409;

/** Where a driver can live, in the order the form lists the places. */
export const HOME_PLACES = ['da-nang', 'hoi-an', 'hue', 'quang-tri', 'quang-binh'] as const;
export type HomePlace = (typeof HOME_PLACES)[number];

/** What a driver may miss to be shown on the web, in the order the api lists it. */
const MISSING_TO_SHOW = [
  'consent',
  'photo',
  'drivingSince',
  'homePlace',
  'languages',
  'highlight',
  'introduction',
] as const;

/** Null: this language has no such text, and the web shows the English one. */
const driverTextSchema = z.object({
  highlight: z.string().nullable(),
  introduction: z.string().nullable(),
});
export type DriverText = z.infer<typeof driverTextSchema>;

const adminDriverSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  photo: z
    .object({ id: z.string(), key: z.string(), width: z.number().int(), height: z.number().int() })
    .nullable(),
  drivingSince: z.number().int().nullable(),
  homePlace: z.enum(HOME_PLACES).nullable(),
  languages: z.array(z.enum(CONTENT_LOCALES)),
  /** The day the driver agreed, YYYY-MM-DD in Vietnam, which the api writes; null for no consent. */
  consentedOn: z.iso.date().nullable(),
  isVisible: z.boolean(),
  translations: z.object({
    en: driverTextSchema,
    vi: driverTextSchema,
    ko: driverTextSchema,
    zh: driverTextSchema,
    ja: driverTextSchema,
    fr: driverTextSchema,
  }),
  missingToShow: z.array(z.enum(MISSING_TO_SHOW)),
  version: z.number().int(),
  savedAt: z.string(),
});
export type AdminDriver = z.infer<typeof adminDriverSchema>;

const adminDriverListSchema = z.object({ drivers: z.array(adminDriverSchema) });
export type AdminDriverList = z.infer<typeof adminDriverListSchema>;

export interface DriverInput {
  firstName: string;
  /** A photo just uploaded, or the one the driver has; null for none, which deletes the one there was. */
  photoId: string | null;
  drivingSince: number | null;
  homePlace: HomePlace | null;
  languages: ContentLocale[];
  hasConsent: boolean;
  isVisible: boolean;
  /** Every language: the api refuses a save that leaves one out, so none is deleted by mistake. */
  translations: Record<ContentLocale, DriverText>;
}

export interface UpdateDriverInput extends DriverInput {
  version: number;
}

export const driversKeys = {
  all: ['drivers'] as const,
  list: () => [...driversKeys.all, 'list'] as const,
  detail: (driverId: string) => [...driversKeys.all, 'detail', driverId] as const,
  photo: (key: string) => [...driversKeys.all, 'photo', key] as const,
};

export function getDrivers(): Promise<AdminDriverList> {
  return api.get(API_ENDPOINTS.adminDrivers, { schema: adminDriverListSchema });
}

export function getDriver(driverId: string): Promise<AdminDriver> {
  return api.get(adminDriverPath(driverId), { schema: adminDriverSchema });
}

function addDriver(input: DriverInput): Promise<AdminDriver> {
  return api.post(API_ENDPOINTS.adminDrivers, input, { schema: adminDriverSchema });
}

function updateDriver(driverId: string, input: UpdateDriverInput): Promise<AdminDriver> {
  return api.put(adminDriverPath(driverId), input, { schema: adminDriverSchema });
}

/** The small portrait of a key, a square JPEG, read with the token of the session. */
export function getDriverPhoto(key: string): Promise<Blob> {
  return api.get<Blob>(adminDriverPhotoPath(key), {
    responseType: 'blob',
    headers: { Accept: 'image/jpeg, */*;q=0.1' },
  });
}

/** Whether a failed save was refused because the driver was saved elsewhere since the form read it (NFR7). */
export function isDriverConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

export function driversQueryOptions() {
  return queryOptions({
    queryKey: driversKeys.list(),
    queryFn: getDrivers,
    // The page shows its own message when the list does not load.
    meta: { skipGlobalError: true },
  });
}

export function useDrivers() {
  return useQuery(driversQueryOptions());
}

/** One driver, or nothing while `driverId` is null, the form of a new driver. */
export function useDriver(driverId: string | null) {
  return useQuery({
    queryKey: driversKeys.detail(driverId ?? ''),
    queryFn: () => getDriver(driverId ?? ''),
    enabled: driverId !== null,
    meta: { skipGlobalError: true },
    // The form takes the driver once, when it opens, and owns what the admin types from then on: every visit reads it
    // again, and a refetch while it is open would change nothing.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useDriverPhoto(key: string) {
  return useQuery({
    queryKey: driversKeys.photo(key),
    queryFn: () => getDriverPhoto(key),
    // Another photo has another key, so the one of a key never changes. One that does not load leaves the icon of a
    // person in its place, which says enough.
    staleTime: Infinity,
    meta: { skipGlobalError: true },
  });
}

export interface SaveDriverVariables {
  /** The driver to save with the version the form read, or null to add a new one. */
  saved: { id: string; version: number } | null;
  input: DriverInput;
}

/** Adds or saves a driver (ADM-FLT04.12); the form then takes the answer, and the list loads again. */
export function useSaveDriver() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ saved, input }: SaveDriverVariables) =>
      saved === null
        ? addDriver(input)
        : updateDriver(saved.id, { ...input, version: saved.version }),
    // The form shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: driversKeys.list() });
    },
  });
}
