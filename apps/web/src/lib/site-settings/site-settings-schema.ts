import * as z from 'zod';

import { defaultHolidayTheme, type HolidayTheme, isHolidayTheme } from '~/config/holiday-themes';

/**
 * The public site settings of `GET /api/v1/site-settings`, as the web uses them (API Contract "Cài đặt site" of the
 * plan of PCAR-8). The response is untrusted data (NFR11): this schema checks its shape, and `contact-links.ts` checks
 * the format of each channel before it becomes a link.
 */

/** The contact channels of the API Contract. */
export const contactChannels = [
  'whatsapp',
  'zalo',
  'messenger',
  'kakaotalk',
  'line',
  'phone',
] as const;
export type ContactChannel = (typeof contactChannels)[number];

/** The value of each channel that has one: digits of E.164 with no "+" for a number, an account ID otherwise. */
export type ContactChannelValues = Partial<Record<ContactChannel, string>>;

export interface SiteSettings {
  /** The brand name, 1 to 60 characters: wordmark, title, Open Graph, JSON-LD and copyright (AC30). */
  readonly brandName: string;
  /** The holiday theme; a code with no tokens is `default`. */
  readonly holidayTheme: HolidayTheme;
  readonly contactChannels: ContactChannelValues;
}

/** The longest brand name the api accepts (the CHECK of `app.site_settings`, NFR11). */
export const BRAND_NAME_MAX_LENGTH = 60;

/** Keeps the known channels whose value is a string; an unknown channel or a value of another type is left out. */
function pickContactChannels(value: Record<string, unknown>): ContactChannelValues {
  const picked: ContactChannelValues = {};
  for (const channel of contactChannels) {
    const channelValue = value[channel];
    if (typeof channelValue === 'string') picked[channel] = channelValue;
  }
  return picked;
}

/**
 * The response of the api. A brand name that is missing, empty or too long fails the whole response, which then counts
 * as an error of the api (NFR6). A theme with no tokens is `default`, and a malformed list of channels is no channel.
 */
export const siteSettingsSchema: z.ZodType<SiteSettings, unknown> = z.object({
  brandName: z.string().trim().min(1).max(BRAND_NAME_MAX_LENGTH),
  holidayTheme: z
    .string()
    .catch(defaultHolidayTheme)
    .transform((code): HolidayTheme => (isHolidayTheme(code) ? code : defaultHolidayTheme)),
  contactChannels: z.record(z.string(), z.unknown()).catch({}).transform(pickContactChannels),
});
