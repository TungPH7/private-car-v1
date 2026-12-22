/**
 * The months in English, fixed: Intl writes a date differently from one browser or ICU version to another, such as a
 * comma after the year, and the messages of WhatsApp are compared word for word (AC2 of PCAR-52, AC6 of PCAR-104).
 */
export const ENGLISH_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** The days of a month, 1 to 12, of a year of the Gregorian calendar. */
export function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one; UTC, so no time zone of the device takes part.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
