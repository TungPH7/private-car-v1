import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { type ContentLocale } from '@/config/content-locales';
import { OPTIMISTIC_LOCK_CONFLICT } from '@/features/places/api/places';
import { api } from '@/lib/api/api';
import { isApiError } from '@/lib/api/api-error';
import { API_ENDPOINTS } from '@/lib/api/endpoints';

// The contact channels of the web (API Contract "Kênh liên hệ của admin" of docs/specs/PCAR-152/plan.md), with
// site-settings:manage:
// - GET /api/v1/admin/contact-settings: the whole form, channels that are off included;
// - PUT /api/v1/admin/contact-settings: saves the whole form at once, or nothing, with the version it read → 200
//   AdminContactSettings; 400 VALIDATION_FAILED with each wrong field; 409 OPTIMISTIC_LOCK_CONFLICT when it was saved
//   elsewhere since.
// zod checks every response at the boundary.

const HTTP_CONFLICT = 409;

/** The seven channels, in the order of the form. */
export const CONTACT_CHANNELS = [
  'whatsapp',
  'zalo',
  'messenger',
  'kakaotalk',
  'line',
  'wechat',
  'phone',
] as const;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];

const channelSchema = z.object({
  /** A channel that is off keeps its value, for when it is on again. */
  value: z.string().nullable(),
  isEnabled: z.boolean(),
});

const contactSettingsSchema = z.object({
  channels: z.object({
    whatsapp: channelSchema,
    zalo: channelSchema,
    messenger: channelSchema,
    kakaotalk: channelSchema,
    line: channelSchema,
    wechat: channelSchema,
    phone: channelSchema,
  }),
  wechatQr: z
    .object({ id: z.string(), key: z.string(), width: z.number().int(), height: z.number().int() })
    .nullable(),
  /** The message written in advance in each language, with {brand} in it. */
  openingMessages: z.object({
    en: z.string(),
    vi: z.string(),
    ko: z.string(),
    zh: z.string(),
    ja: z.string(),
    fr: z.string(),
  }),
  address: z.string().nullable(),
  mapEmbedUrl: z.string().nullable(),
  /** "HH:mm" on the half hour, the clock of Vietnam. */
  replyHours: z.object({ from: z.string(), to: z.string() }).nullable(),
  version: z.number().int(),
  /** Null until the first save in the admin. */
  savedAt: z.string().nullable(),
});
export type AdminContactSettings = z.infer<typeof contactSettingsSchema>;

export interface ContactSettingsInput {
  channels: Record<ContactChannel, { value: string | null; isEnabled: boolean }>;
  /** An image just uploaded, or the one the form has. */
  wechatQrImageId: string | null;
  openingMessages: Record<ContentLocale, string>;
  address: string | null;
  /** The URL alone: the api refuses the HTML of the embed code (AC32). */
  mapEmbedUrl: string | null;
  replyHours: { from: string; to: string } | null;
  version: number;
}

export const contactSettingsKeys = {
  all: ['contact-settings'] as const,
};

export function getContactSettings(): Promise<AdminContactSettings> {
  return api.get(API_ENDPOINTS.adminContactSettings, { schema: contactSettingsSchema });
}

export function saveContactSettings(input: ContactSettingsInput): Promise<AdminContactSettings> {
  return api.put(API_ENDPOINTS.adminContactSettings, input, { schema: contactSettingsSchema });
}

/** Whether a failed save was refused because the form was saved elsewhere since it was read (NFR7). */
export function isContactSettingsConflict(error: unknown): boolean {
  return (
    isApiError(error) && error.status === HTTP_CONFLICT && error.code === OPTIMISTIC_LOCK_CONFLICT
  );
}

export function contactSettingsQueryOptions() {
  return queryOptions({
    queryKey: contactSettingsKeys.all,
    queryFn: getContactSettings,
    // The page shows its own message when the form does not load.
    meta: { skipGlobalError: true },
    // The form takes the settings once, when it opens, and owns what the admin types from then on: every visit reads
    // them again, and a refetch while it is open would change nothing.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useContactSettings() {
  return useQuery(contactSettingsQueryOptions());
}

/** Saves the form (ADM-SET03.8), which then takes the answer, its new version included. */
export function useSaveContactSettings() {
  return useMutation({
    mutationFn: saveContactSettings,
    // The form shows its own message of a failed save, so no toast on top of it.
    meta: { skipGlobalError: true },
  });
}
