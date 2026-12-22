import { type Locale, localeSettings } from '~/config/i18n';
import { ENGLISH_MONTHS } from '~/features/message-bar/model/build-message';
import { daysInMonth } from '~/features/message-bar/model/pickup-time';

/**
 * The date of the WhatsApp forms of Epic PCAR-104 (USR-TRIP02.16, USR-TRIP03.16; AC7, NFR18): a day of the calendar in
 * Vietnam. A value of `<input type="date">` is read as numbers and never goes through a `Date` of the device, so the day
 * in the message is the one the guest chose, whatever their time zone; "past" compares it with today in Vietnam. Pure
 * functions: no React, no I/O.
 */

/** A value of `<input type="date">`: `YYYY-MM-DD`. */
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Writes the parts of a day in Vietnam, with two digits for the month and the day. */
const VIETNAM_DAY = new Intl.DateTimeFormat('en', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** A day of the calendar as numbers. */
export interface TripDate {
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
  readonly day: number;
}

/** Today in Vietnam, as a value of a date field: its `min`, and what a date is compared with. */
export function vietnamToday(nowMs: number): string {
  const parts = VIETNAM_DAY.formatToParts(nowMs);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** The numbers of the value of a date field, or null when it is empty or no real date. */
export function parseTripDate(value: string): TripDate | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

/** Whether a date is before today in Vietnam (AC7). An empty field is never past: the date is optional. */
export function isTripDatePast(value: string, nowMs: number): boolean {
  if (parseTripDate(value) === null) return false;
  // Both values are zero-padded and of the same shape, so their order is the order of their text.
  return value < vietnamToday(nowMs);
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** The languages whose date is written by hand, so it is the same in every browser, word for word as AC6 has it. */
const HAND_WRITTEN_DATE: Partial<Record<Locale, (date: TripDate) => string>> = {
  vi: ({ year, month, day }) => `${twoDigits(day)}/${twoDigits(month)}/${year}`,
  en: ({ year, month, day }) => `${day} ${ENGLISH_MONTHS[month - 1] ?? ''} ${year}`,
};

/** The date as the language writes it, for the message. The other languages through Intl, in UTC on both sides. */
export function formatTripDate(date: TripDate, locale: Locale): string {
  const handWritten = HAND_WRITTEN_DATE[locale];
  if (handWritten) return handWritten(date);
  return new Intl.DateTimeFormat(localeSettings[locale].languageTag, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(date.year, date.month - 1, date.day));
}
