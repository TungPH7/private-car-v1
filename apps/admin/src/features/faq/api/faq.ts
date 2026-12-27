import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { z } from 'zod';

import { type ContentLocale } from '@/config/content-locales';
import { infoPagesKeys } from '@/features/info-pages/api/info-pages';
import { OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { adminFaqItemPath, API_ENDPOINTS } from '@/lib/api/endpoints';

// The questions of the FAQ in the admin (API Contract "FAQ của admin" of docs/specs/PCAR-152/plan.md, and the versions of
// the list that PCAR-162 adds to it), with info-page:manage:
// - GET /api/v1/admin/faq-items: every question, hidden ones included, by group then by place in the group;
// - POST /api/v1/admin/faq-items: adds a question, last in its group → 201 AdminFaqItem; 400 VALIDATION_FAILED;
//   409 FAQ_LIMIT_REACHED when there are 60;
// - PUT /api/v1/admin/faq-items/{itemId}: saves it with the version the dialog read → 200 AdminFaqItem, last in its
//   group when the group changed; 400; 404; 409 OPTIMISTIC_LOCK_CONFLICT when it was saved elsewhere since;
// - DELETE /api/v1/admin/faq-items/{itemId} → 204; 404;
// - PUT /api/v1/admin/faq-list: the order and the switches, every question once with the version the list read → 204;
//   409 FAQ_LIST_STALE when any of them changed elsewhere since.
// zod checks every response at the boundary.

/** The code of a 409 of POST: the FAQ has its 60 questions. */
export const FAQ_LIMIT_REACHED = 'FAQ_LIMIT_REACHED';
/** The code of a 409 of PUT faq-list: the list on screen is no longer the saved one. */
export const FAQ_LIST_STALE = 'FAQ_LIST_STALE';

const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

/** The groups of the FAQ, in the order of the web. */
export const FAQ_GROUPS = ['booking', 'prices', 'airport', 'changes'] as const;
export type FaqGroup = (typeof FAQ_GROUPS)[number];

const faqTranslationSchema = z.object({
  question: z.string(),
  /** The short Markdown, as typed. */
  answer: z.string(),
});
export type FaqTranslation = z.infer<typeof faqTranslationSchema>;

/** Null: this language has no text, and the web shows the English one. */
const translationSchema = faqTranslationSchema.nullable();

const adminFaqItemSchema = z.object({
  id: z.string(),
  group: z.enum(FAQ_GROUPS),
  isVisible: z.boolean(),
  translations: z.object({
    en: translationSchema,
    vi: translationSchema,
    ko: translationSchema,
    zh: translationSchema,
    ja: translationSchema,
    fr: translationSchema,
  }),
  version: z.number().int(),
});
export type AdminFaqItem = z.infer<typeof adminFaqItemSchema>;

const adminFaqItemsSchema = z
  .object({ items: z.array(adminFaqItemSchema) })
  .transform(({ items }) => items);

export interface FaqItemInput {
  group: FaqGroup;
  isVisible: boolean;
  /** Every language: the api refuses a save that leaves one out, so none is deleted by mistake. */
  translations: Record<ContentLocale, FaqTranslation | null>;
}

/** A save of the dialog: a new question, or one the api holds, with the version the dialog read. */
export interface SaveFaqItem {
  saved: Pick<AdminFaqItem, 'id' | 'version'> | null;
  input: FaqItemInput;
}

export interface FaqListInput {
  items: Pick<AdminFaqItem, 'id' | 'isVisible' | 'version'>[];
}

export const faqKeys = {
  all: ['faq'] as const,
  items: () => [...faqKeys.all, 'items'] as const,
};

export function getFaqItems(): Promise<AdminFaqItem[]> {
  return api.get(API_ENDPOINTS.adminFaqItems, { schema: adminFaqItemsSchema });
}

export function saveFaqItem({ saved, input }: SaveFaqItem): Promise<AdminFaqItem> {
  if (saved === null)
    return api.post(API_ENDPOINTS.adminFaqItems, input, { schema: adminFaqItemSchema });
  const body = { ...input, version: saved.version };
  return api.put(adminFaqItemPath(saved.id), body, { schema: adminFaqItemSchema });
}

export function deleteFaqItem(itemId: string): Promise<void> {
  return api.delete<void>(adminFaqItemPath(itemId));
}

export function saveFaqList(input: FaqListInput): Promise<void> {
  return api.put<void>(API_ENDPOINTS.adminFaqList, input);
}

function isConflict(error: unknown, code: string): boolean {
  return isApiError(error) && error.status === HTTP_CONFLICT && error.code === code;
}

/** Whether the question is not there any more, deleted elsewhere. */
export function isFaqItemGone(error: unknown): boolean {
  return isApiError(error) && error.status === HTTP_NOT_FOUND;
}

/** Whether a save of the dialog was refused because the question was saved, or deleted, elsewhere since (NFR7). */
export function isFaqItemConflict(error: unknown): boolean {
  return isConflict(error, OPTIMISTIC_LOCK_CONFLICT) || isFaqItemGone(error);
}

export function isFaqFull(error: unknown): boolean {
  return isConflict(error, FAQ_LIMIT_REACHED);
}

export function isFaqListStale(error: unknown): boolean {
  return isConflict(error, FAQ_LIST_STALE);
}

export function faqItemsQueryOptions() {
  return queryOptions({
    queryKey: faqKeys.items(),
    queryFn: getFaqItems,
    // The page shows its own message when the list does not load.
    meta: { skipGlobalError: true },
    // Every visit reads the list again, and nothing reads it behind the changes that wait on the page: a save sends the
    // versions the admin saw, so the api can refuse to go over a change made elsewhere (FAQ_LIST_STALE).
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useFaqItems() {
  return useQuery(faqItemsQueryOptions());
}

/** Adds or saves a question, at once on the web (ADM-INFO03.5); the page puts the answer in its list. */
export function useSaveFaqItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveFaqItem,
    // The dialog shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
    onSuccess: () => recount(queryClient),
  });
}

/** Deletes a question (ADM-INFO03.6). */
export function useDeleteFaqItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteFaqItem,
    meta: { skipGlobalError: true },
    onSuccess: () => recount(queryClient),
  });
}

/** Saves the order and the switches (ADM-INFO03.4). It is done once the list, with its new versions, is read again. */
export function useSaveFaqList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveFaqList,
    meta: { skipGlobalError: true },
    onSuccess: async (_saved, input) => {
      // What was saved is on screen even when the list is not read again: its old versions then get a 409, not a loss.
      queryClient.setQueryData(faqItemsQueryOptions().queryKey, (items = []) =>
        input.items.flatMap(({ id, isVisible }) => {
          const item = items.find((candidate) => candidate.id === id);
          return item ? [{ ...item, isVisible }] : [];
        }),
      );
      await queryClient.invalidateQueries({ queryKey: faqKeys.items() });
    },
  });
}

/** The Information pages page reads its number of questions again. */
function recount(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: infoPagesKeys.list() });
}
