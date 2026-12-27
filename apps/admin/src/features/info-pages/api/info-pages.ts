import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { CONTENT_LOCALES, type ContentLocale } from '@/config/content-locales';
import { OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { adminInfoPagePath, API_ENDPOINTS } from '@/lib/api/endpoints';

// The information pages of the admin (API Contract "Trang thông tin của admin" of docs/specs/PCAR-152/plan.md), with
// info-page:manage:
// - GET /api/v1/admin/info-pages: the five pages with the languages that have a text and their last save, and the number
//   of questions of the FAQ;
// - GET /api/v1/admin/info-pages/{page}: one page with its texts in the 6 languages; 404 RESOURCE_NOT_FOUND;
// - PUT /api/v1/admin/info-pages/{page}: saves every language and the image at once, or nothing, with the version the
//   form read → 200 AdminInfoPage; 400 VALIDATION_FAILED with each wrong field; 404; 409 OPTIMISTIC_LOCK_CONFLICT when
//   it was saved elsewhere since.
// zod checks every response at the boundary.

const HTTP_CONFLICT = 409;

/** The five pages, in the order of the list. The code of a page is also its path on the web. */
export const INFO_PAGE_CODES = [
  'about',
  'how-booking-works',
  'cancellation-policy',
  'privacy-policy',
  'terms',
] as const;
export type InfoPageCode = (typeof INFO_PAGE_CODES)[number];

export function isInfoPageCode(value: string | undefined): value is InfoPageCode {
  return (INFO_PAGE_CODES as readonly (string | undefined)[]).includes(value);
}

const infoPageTranslationSchema = z.object({
  title: z.string(),
  seoDescription: z.string(),
  /** The short Markdown, as typed. */
  body: z.string(),
});
export type InfoPageTranslation = z.infer<typeof infoPageTranslationSchema>;

/** Null: this language has no text, and the web shows the English one. */
const translationSchema = infoPageTranslationSchema.nullable();

const adminInfoPageSchema = z.object({
  page: z.enum(INFO_PAGE_CODES),
  /** The photo of the page About us; null on every other page. */
  image: z
    .object({ id: z.string(), key: z.string(), width: z.number().int(), height: z.number().int() })
    .nullable(),
  translations: z.object({
    en: translationSchema,
    vi: translationSchema,
    ko: translationSchema,
    zh: translationSchema,
    ja: translationSchema,
    fr: translationSchema,
  }),
  /** The date of "Last updated" on the web: the last save, or when the draft came. */
  contentUpdatedAt: z.string(),
  version: z.number().int(),
});
export type AdminInfoPage = z.infer<typeof adminInfoPageSchema>;

const adminInfoPageListSchema = z.object({
  pages: z.array(
    z.object({
      page: z.enum(INFO_PAGE_CODES),
      locales: z.array(z.enum(CONTENT_LOCALES)),
      contentUpdatedAt: z.string(),
    }),
  ),
  /** The questions of the FAQ, hidden ones included: the number of its tab. */
  faqItemCount: z.number().int().nonnegative(),
});
export type AdminInfoPageList = z.infer<typeof adminInfoPageListSchema>;
export type InfoPageSummary = AdminInfoPageList['pages'][number];

export interface UpdateInfoPageInput {
  /** An image just uploaded, or the one the page has; null on every page but About us. */
  imageId: string | null;
  /** Every language: the api refuses a save that leaves one out, so none is deleted by mistake. */
  translations: Record<ContentLocale, InfoPageTranslation | null>;
  version: number;
}

export const infoPagesKeys = {
  all: ['info-pages'] as const,
  list: () => [...infoPagesKeys.all, 'list'] as const,
  detail: (page: InfoPageCode) => [...infoPagesKeys.all, 'detail', page] as const,
};

export function getInfoPages(): Promise<AdminInfoPageList> {
  return api.get(API_ENDPOINTS.adminInfoPages, { schema: adminInfoPageListSchema });
}

export function getInfoPage(page: InfoPageCode): Promise<AdminInfoPage> {
  return api.get(adminInfoPagePath(page), { schema: adminInfoPageSchema });
}

export function saveInfoPage(
  page: InfoPageCode,
  input: UpdateInfoPageInput,
): Promise<AdminInfoPage> {
  return api.put(adminInfoPagePath(page), input, { schema: adminInfoPageSchema });
}

/** Whether a failed save was refused because the page was saved elsewhere since the form read it (NFR7). */
export function isInfoPageConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

export function infoPagesQueryOptions() {
  return queryOptions({
    queryKey: infoPagesKeys.list(),
    queryFn: getInfoPages,
    // The page shows its own message when the list does not load.
    meta: { skipGlobalError: true },
  });
}

export function useInfoPages() {
  return useQuery(infoPagesQueryOptions());
}

export function infoPageQueryOptions(page: InfoPageCode) {
  return queryOptions({
    queryKey: infoPagesKeys.detail(page),
    queryFn: () => getInfoPage(page),
    meta: { skipGlobalError: true },
    // The form takes the page once, when it opens, and owns what the admin types from then on: every visit reads it
    // again, and a refetch while it is open would change nothing.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useInfoPage(page: InfoPageCode) {
  return useQuery(infoPageQueryOptions(page));
}

/** Saves a page (ADM-INFO02.9); the form then takes the answer, its new version included, and the list loads again. */
export function useSaveInfoPage(page: InfoPageCode) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateInfoPageInput) => saveInfoPage(page, input),
    // The form shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: infoPagesKeys.list() });
    },
  });
}
