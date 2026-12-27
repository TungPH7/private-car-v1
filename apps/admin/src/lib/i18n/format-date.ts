import { type Locale } from './config';
import { formatClockTime } from './format-time';

/** The time zone the web writes its dates in, as "Last updated" of a policy page: the one of the business. */
export const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** How each language of the admin writes a day: 24/12/2026, or 24 Dec 2026, which no reader takes for another day. */
const DAY_FORMAT: Readonly<Record<Locale, { tag: string; options: Intl.DateTimeFormatOptions }>> = {
  vi: { tag: 'vi', options: { day: '2-digit', month: '2-digit', year: 'numeric' } },
  en: { tag: 'en-GB', options: { day: 'numeric', month: 'short', year: 'numeric' } },
};

/** The day of a moment, in the time zone of the device unless another one is given. */
export function formatDay(isoInstant: string, locale: Locale, timeZone?: string): string {
  const { tag, options } = DAY_FORMAT[locale];
  return new Intl.DateTimeFormat(tag, { ...options, ...(timeZone ? { timeZone } : {}) }).format(
    new Date(isoInstant),
  );
}

/** The day and the time of a moment on this device, such as the "24/12/2026 10:42" of a last edit (ADM-INFO01.3). */
export function formatDayTime(isoInstant: string, locale: Locale): string {
  return `${formatDay(isoInstant, locale)} ${formatClockTime(isoInstant, locale)}`;
}
