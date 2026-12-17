import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { API_ENDPOINTS } from '@/lib/api/endpoints';

// The USD exchange rate of the web (API Contract "Tỷ giá" of docs/specs/PCAR-52/plan.md), with exchange-rate:manage:
// - GET /api/v1/admin/exchange-rate: the rate in use, or null, with its version;
// - PUT /api/v1/admin/exchange-rate, body { vndPerUsd, version }: saves it, null to clear it. The version is the one
//   the page read: 409 OPTIMISTIC_LOCK_CONFLICT when the rate was saved elsewhere since, and nothing is written. A rate
//   out of 10,000–100,000 or not whole is 400 VALIDATION_FAILED on the field vndPerUsd.
// zod checks both answers at the boundary. The web reads the rate through the public route API, not through this one.

/** The code of a 409 of PUT: the rate was saved elsewhere since the page read it (NFR10). */
export const OPTIMISTIC_LOCK_CONFLICT = 'OPTIMISTIC_LOCK_CONFLICT';
/** The code of a 400 of PUT that names the fields it refuses. */
export const VALIDATION_FAILED = 'VALIDATION_FAILED';
/** The field of the rate, in the errors of a 400. */
export const VND_PER_USD_FIELD = 'vndPerUsd';

const HTTP_BAD_REQUEST = 400;
const HTTP_CONFLICT = 409;

const exchangeRateSchema = z.object({
  /** Dong for 1 US dollar, a whole number from 10,000 to 100,000, or null when the web shows VND only. */
  vndPerUsd: z.number().int().nullable(),
  version: z.number().int().nonnegative(),
  /** When the rate was last saved, ISO-8601 UTC: the save status line shows it as HH:mm of the device. */
  updatedAt: z.iso.datetime({ offset: true }),
});

export type ExchangeRate = z.infer<typeof exchangeRateSchema>;

export interface ExchangeRateUpdate {
  vndPerUsd: number | null;
  version: number;
}

/** The body of a 400, read defensively: only the names of the refused fields matter here. */
const validationBodySchema = z.object({
  errors: z.array(z.object({ field: z.string() })),
});

export const exchangeRateKeys = {
  all: ['exchange-rate'] as const,
};

export function getExchangeRate(): Promise<ExchangeRate> {
  return api.get(API_ENDPOINTS.adminExchangeRate, { schema: exchangeRateSchema });
}

export function saveExchangeRate(update: ExchangeRateUpdate): Promise<ExchangeRate> {
  return api.put(API_ENDPOINTS.adminExchangeRate, update, { schema: exchangeRateSchema });
}

/** Whether a save was refused because the rate was saved elsewhere since the page read it: reload, then save again. */
export function isExchangeRateConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

/** Whether a save was refused because of the rate itself, which the page shows as the error of the field. */
export function isVndPerUsdRefused(error: unknown): boolean {
  if (!isApiError(error) || error.status !== HTTP_BAD_REQUEST || error.code !== VALIDATION_FAILED) {
    return false;
  }
  const body = validationBodySchema.safeParse(error.details);
  return body.success && body.data.errors.some(({ field }) => field === VND_PER_USD_FIELD);
}

export function exchangeRateQueryOptions() {
  return queryOptions({
    queryKey: exchangeRateKeys.all,
    queryFn: getExchangeRate,
    // The page shows its own message when the rate does not load.
    meta: { skipGlobalError: true },
  });
}

export function useExchangeRate() {
  return useQuery(exchangeRateQueryOptions());
}

/** Saves the rate (ADM-SET02.9); once saved, the cached rate takes it with its new version. A refusal leaves it. */
export function useSaveExchangeRate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveExchangeRate,
    // The page shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: (saved) => {
      queryClient.setQueryData<ExchangeRate>(exchangeRateKeys.all, saved);
    },
  });
}
