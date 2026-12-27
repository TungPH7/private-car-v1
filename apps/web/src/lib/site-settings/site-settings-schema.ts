import * as z from 'zod';

import { defaultHolidayTheme, type HolidayTheme, isHolidayTheme } from '~/config/holiday-themes';
import { type Locale, locales } from '~/config/i18n';
import { siteDefaults } from '~/config/site-defaults';
import { type ImageRef, imageRefSchema } from '~/lib/routes/route-schema';

/**
 * The public site settings of `GET /api/v1/site-settings`, as the web uses them (API Contract "Cài đặt site" of the
 * plan of PCAR-8, and "Cài đặt site công khai, phần thêm" of the plan of PCAR-152). The response is untrusted data
 * (NFR11): this schema checks its shape, and `contact-links.ts` checks the format of each channel before it becomes a
 * link.
 */

/** The contact channels of the API Contract. */
export const contactChannels = [
  'whatsapp',
  'zalo',
  'messenger',
  'kakaotalk',
  'line',
  'wechat',
  'phone',
] as const;
export type ContactChannel = (typeof contactChannels)[number];

/** The value of each channel that has one: digits of E.164 with no "+" for a number, an account ID otherwise. */
export type ContactChannelValues = Partial<Record<ContactChannel, string>>;

/** The message written in advance in each language, with {brand} still in it; a language with none is left out. */
export type OpeningMessages = Partial<Record<Locale, string>>;

/** The hours in which the owner answers, "HH:mm" on the clock of Vietnam. */
export interface ReplyHours {
  readonly from: string;
  readonly to: string;
}

/** What the Contact page shows beside the channels; `null` for what the admin has not given. */
export interface ContactInfo {
  /** Shown as the admin wrote it, in every language. */
  readonly address: string | null;
  /** The embed link of Google Maps, its format checked: it goes into the `src` of a frame (NFR9 of PCAR-152). */
  readonly mapEmbedUrl: string | null;
  readonly replyHours: ReplyHours | null;
  /** One address, with no sign that adds a part to a `mailto:` link (NFR9 of PCAR-152). */
  readonly email: string | null;
}

export interface SiteSettings {
  /** The brand name, 1 to 60 characters: wordmark, title, Open Graph, JSON-LD and copyright (AC30). */
  readonly brandName: string;
  /** The holiday theme; a code with no tokens is `default`. */
  readonly holidayTheme: HolidayTheme;
  readonly contactChannels: ContactChannelValues;
  /** The QR code of WeChat, which the Contact page shows with the ID; `null` with none. */
  readonly wechatQr: ImageRef | null;
  readonly openingMessages: OpeningMessages;
  readonly contactInfo: ContactInfo;
}

/** The longest brand name the api accepts (the CHECK of `app.site_settings`, NFR11). */
export const BRAND_NAME_MAX_LENGTH = 60;

/** The longest texts the api accepts (the CHECKs of V25 of its database). */
const OPENING_MESSAGE_MAX_LENGTH = 300;
const ADDRESS_MAX_LENGTH = 200;
const EMAIL_MAX_LENGTH = 254;
const MAP_EMBED_URL_MAX_LENGTH = 2000;

/** One address: no space, and none of the signs that add a second address or a header to a `mailto:` link. */
const EMAIL_PATTERN = /^[^\s@?&%#,;:<>()"\\]+@[^\s@?&%#,;:<>()"\\]+$/;

/** The one link that goes into a frame of the web: the embed of Google Maps, with no sign that ends an attribute. */
const MAP_EMBED_URL_PATTERN = /^https:\/\/www\.google\.com\/maps\/embed\?pb=[^\s"'<>\\#]+$/;

/** "HH:mm" on a 24-hour clock. */
const TIME_PATTERN = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;

/** Keeps the known channels whose value is a string; an unknown channel or a value of another type is left out. */
function pickContactChannels(value: Record<string, unknown>): ContactChannelValues {
  const picked: ContactChannelValues = {};
  for (const channel of contactChannels) {
    const channelValue = value[channel];
    if (typeof channelValue === 'string') picked[channel] = channelValue;
  }
  return picked;
}

const openingMessageSchema = z
  .string()
  .max(OPENING_MESSAGE_MAX_LENGTH)
  .refine((message) => message.trim() !== '');

/** Keeps the well-formed message of each language of the web. */
function pickOpeningMessages(value: Record<string, unknown>): OpeningMessages {
  const picked: OpeningMessages = {};
  for (const locale of locales) {
    const message = openingMessageSchema.safeParse(value[locale]);
    if (message.success) picked[locale] = message.data;
  }
  return picked;
}

const contactInfoSchema = z.object({
  address: z.string().trim().min(1).max(ADDRESS_MAX_LENGTH).nullable().catch(null),
  mapEmbedUrl: z
    .string()
    .max(MAP_EMBED_URL_MAX_LENGTH)
    .regex(MAP_EMBED_URL_PATTERN)
    .nullable()
    .catch(null),
  replyHours: z
    .object({ from: z.string().regex(TIME_PATTERN), to: z.string().regex(TIME_PATTERN) })
    .nullable()
    .catch(null),
  email: z.string().max(EMAIL_MAX_LENGTH).regex(EMAIL_PATTERN).nullable().catch(null),
});

/**
 * The response of the api. A brand name that is missing, empty or too long fails the whole response, which then counts
 * as an error of the api (NFR6). A theme with no tokens is `default`, and a malformed list of channels is no channel.
 * A field of PCAR-152 that is missing, as in the answer of an older api, or malformed is empty, and the rest stays.
 */
export const siteSettingsSchema: z.ZodType<SiteSettings, unknown> = z.object({
  brandName: z.string().trim().min(1).max(BRAND_NAME_MAX_LENGTH),
  holidayTheme: z
    .string()
    .catch(defaultHolidayTheme)
    .transform((code): HolidayTheme => (isHolidayTheme(code) ? code : defaultHolidayTheme)),
  contactChannels: z.record(z.string(), z.unknown()).catch({}).transform(pickContactChannels),
  wechatQr: imageRefSchema.nullable().catch(null),
  openingMessages: z.record(z.string(), z.unknown()).catch({}).transform(pickOpeningMessages),
  contactInfo: contactInfoSchema.catch(siteDefaults.contactInfo),
});
