/**
 * The pickup time of the message bar (USR-HOME01.26, AC7 of PCAR-52; "Thanh nhắn tin" of the plan). The time is the
 * one at the place of pickup, Vietnam time, whatever the time zone of the device: a guest in Korea or in France books
 * before the trip. So a value of `<input type="datetime-local">` is read as numbers and never goes through a `Date` of
 * the device, and "past" compares it with the time of Vietnam now. Pure functions: no React, no I/O.
 */

/** Vietnam is UTC+7 all year, with no summer time (Asia/Ho_Chi_Minh). */
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/** The length of a datetime-local value to the minute: `YYYY-MM-DDTHH:mm`. */
const MINUTE_LENGTH = 16;

/** `YYYY-MM-DDTHH:mm`, with seconds and their fraction allowed and left out. */
const DATETIME_LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,3})?)?$/;

/** A pickup time as numbers: the wall clock of the place of pickup. */
export interface PickupTime {
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
  readonly day: number;
  /** 0 to 23. */
  readonly hour: number;
  readonly minute: number;
}

/** The days of a month of a year of the Gregorian calendar. */
export function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one; UTC, so no time zone of the device takes part.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The numbers of a datetime-local value, or null when it is empty or no real date and time. */
export function parsePickupTime(value: string): PickupTime | null {
  const match = DATETIME_LOCAL_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1, 6).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  if (hour > 23 || minute > 59) return null;
  return { year, month, day, hour, minute };
}

/** Now in Vietnam, as a datetime-local value to the minute: the `min` of the field, set once the page has hydrated. */
export function vietnamNow(nowMs: number): string {
  return new Date(nowMs + VIETNAM_OFFSET_MS).toISOString().slice(0, MINUTE_LENGTH);
}

/**
 * Whether a pickup time is before this minute in Vietnam (AC7). An empty field, or a value that is no date and time,
 * is never past: the field may stay empty (AC6).
 */
export function isPickupTimePast(value: string, nowMs: number): boolean {
  if (parsePickupTime(value) === null) return false;
  // Both values are zero-padded and of the same shape, so their order is the order of their text.
  return value.slice(0, MINUTE_LENGTH) < vietnamNow(nowMs);
}
