import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import {
  siteSettingsKeys,
  type SiteSettings,
} from '@/features/site-settings/api/get-site-settings';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { API_ENDPOINTS } from '@/lib/api/endpoints';

// The brand of the site (API Contract "Thương hiệu của admin" of docs/specs/PCAR-152/plan.md), with
// site-settings:manage:
// - GET /api/v1/admin/brand: the name, the contact email and the version of the two;
// - PUT /api/v1/admin/brand, body { brandName, email, version }: saves both or nothing → 200 AdminBrand; 400
//   VALIDATION_FAILED with each wrong field; 409 OPTIMISTIC_LOCK_CONFLICT when it was saved elsewhere since the form
//   read it. The version is the brand's own: a save of the contact channels or of the holiday theme leaves it alone.
// zod checks both answers at the boundary.

const HTTP_CONFLICT = 409;

const adminBrandSchema = z.object({
  brandName: z.string(),
  /** Null: the Contact page of the web shows no email. */
  email: z.string().nullable(),
  version: z.number().int(),
  /** The last save, ISO-8601 UTC, or null while the brand is the one the site came with. */
  savedAt: z.iso.datetime({ offset: true }).nullable(),
});
export type AdminBrand = z.infer<typeof adminBrandSchema>;

export type UpdateBrandInput = Pick<AdminBrand, 'brandName' | 'email' | 'version'>;

export const brandKeys = {
  all: ['brand'] as const,
};

export function getBrand(): Promise<AdminBrand> {
  return api.get(API_ENDPOINTS.adminBrand, { schema: adminBrandSchema });
}

export function saveBrand(input: UpdateBrandInput): Promise<AdminBrand> {
  return api.put(API_ENDPOINTS.adminBrand, input, { schema: adminBrandSchema });
}

/** Whether a failed save was refused because the brand was saved elsewhere since the form read it (NFR7). */
export function isBrandConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

export function brandQueryOptions() {
  return queryOptions({
    queryKey: brandKeys.all,
    queryFn: getBrand,
    // The page shows its own message when the brand does not load.
    meta: { skipGlobalError: true },
    // The form takes the brand once, when it opens, and owns what the admin types from then on: every visit reads it
    // again, and a refetch while it is open would change nothing.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useBrand() {
  return useQuery(brandQueryOptions());
}

/**
 * Saves the brand (ADM-SET04.6). Once saved, the cached site settings take the new name, so the wordmark of the sidebar
 * and the previews with {brand} follow at once; with no settings in the cache, the admin asks the api for them again.
 */
export function useSaveBrand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveBrand,
    // The form shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: ({ brandName }) => {
      const settings = queryClient.getQueryData<SiteSettings>(siteSettingsKeys.all);
      if (settings) {
        queryClient.setQueryData<SiteSettings>(siteSettingsKeys.all, { ...settings, brandName });
      } else {
        void queryClient.invalidateQueries({ queryKey: siteSettingsKeys.all });
      }
    },
  });
}
