import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import { type VehicleType, VEHICLE_TYPES } from '@/features/routes/api/routes';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { API_ENDPOINTS } from '@/lib/api/endpoints';

// The hourly packages of the admin (API Contract "Gói thuê theo giờ của admin" of docs/specs/PCAR-104/plan.md), with
// hourly-hire:manage:
// - GET /api/v1/admin/hourly-packages: every package in the order of the web, with the version of the whole list;
// - PUT /api/v1/admin/hourly-packages: saves the whole list, at most 30 packages in the order sent, with the version the
//   page read → 200 with the saved list and its new version; 400 VALIDATION_FAILED; 409 OPTIMISTIC_LOCK_CONFLICT when it
//   was saved elsewhere since. The api saves every package or none.
// zod checks both answers at the boundary. The web reads the packages through a public API, not through this one.

const HTTP_CONFLICT = 409;

/** The prices of a car in a package, each a whole number of 1,000 to 100,000,000 dong, or null for none. */
export interface HourlyPackagePriceInput {
  vehicleType: VehicleType;
  /** The price of the whole package; null beside an extra price is refused (AC19). */
  vnd: number | null;
  extraHourVnd: number | null;
  extraKmVnd: number | null;
}

export interface HourlyPackageInput {
  /** A whole number of 1 to 24. */
  hours: number;
  /** A whole number of 1 to 1,000. */
  kmLimit: number;
  /** At most one per car, a car with no price left out; at least one with the price of the package. */
  prices: HourlyPackagePriceInput[];
}

export interface HourlyPackagesUpdate {
  packages: HourlyPackageInput[];
  version: number;
}

const hourlyPackageSchema = z.object({
  id: z.string(),
  hours: z.number().int(),
  kmLimit: z.number().int(),
  prices: z.array(
    z.object({
      vehicleType: z.enum(VEHICLE_TYPES),
      vnd: z.number().int(),
      extraHourVnd: z.number().int().nullable(),
      extraKmVnd: z.number().int().nullable(),
    }),
  ),
});

const hourlyPackageSetSchema = z.object({
  packages: z.array(hourlyPackageSchema),
  version: z.number().int(),
  /** When the packages were last saved from the admin, ISO-8601 UTC, or null before any save. */
  updatedAt: z.string().nullable(),
});

export type HourlyPackage = z.infer<typeof hourlyPackageSchema>;
export type HourlyPackageSet = z.infer<typeof hourlyPackageSetSchema>;

export function getHourlyPackages(): Promise<HourlyPackageSet> {
  return api.get(API_ENDPOINTS.adminHourlyPackages, { schema: hourlyPackageSetSchema });
}

export function saveHourlyPackages(update: HourlyPackagesUpdate): Promise<HourlyPackageSet> {
  return api.put(API_ENDPOINTS.adminHourlyPackages, update, { schema: hourlyPackageSetSchema });
}

/** Whether a failed save was refused because the packages were saved elsewhere since the page read them (NFR9). */
export function isHourlyPackagesConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

export function hourlyPackagesQueryOptions() {
  return queryOptions({
    queryKey: ['hourly-packages'],
    queryFn: getHourlyPackages,
    // The page shows its own message when the packages do not load.
    meta: { skipGlobalError: true },
    // The form takes the packages once, when it opens, and owns what the admin types from then on: every visit of the
    // page reads them again, and a refetch while it is open would change nothing.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useHourlyPackages() {
  return useQuery(hourlyPackagesQueryOptions());
}

/** Saves every package at once (ADM-TRIP03.14); the form then takes the answer, its new version included. */
export function useSaveHourlyPackages() {
  return useMutation({
    mutationFn: saveHourlyPackages,
    // The page shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
  });
}
