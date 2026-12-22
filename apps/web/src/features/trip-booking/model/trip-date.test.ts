import { describe, expect, it } from 'vitest';

import { locales } from '~/config/i18n';
import {
  formatTripDate,
  isTripDatePast,
  parseTripDate,
  vietnamToday,
} from '~/features/trip-booking/model/trip-date';

// The date of the WhatsApp forms of Epic PCAR-104 (USR-TRIP02.16; AC6, AC7, NFR18): a day of the calendar in Vietnam,
// written as the guest chose it, and "past" against today in Vietnam, whatever the time zone of the device.

/** 23:59:59 on 14/12/2026 in Vietnam, and one second later, midnight. */
const LAST_SECOND_OF_14 = Date.UTC(2026, 11, 14, 16, 59, 59);
const MIDNIGHT_OF_15 = Date.UTC(2026, 11, 14, 17, 0, 0);

describe('vietnamToday', () => {
  it('AC7 is the day in Vietnam to the last second before midnight there', () => {
    expect(vietnamToday(LAST_SECOND_OF_14)).toBe('2026-12-14');
  });

  it('AC7 turns to the next day at midnight in Vietnam, while UTC is still on the day before', () => {
    expect(vietnamToday(MIDNIGHT_OF_15)).toBe('2026-12-15');
  });

  it('writes the month and the day with two digits, as a date field does', () => {
    expect(vietnamToday(Date.UTC(2027, 0, 2, 3))).toBe('2027-01-02');
  });
});

describe('parseTripDate', () => {
  it('splits the value of a date field into numbers', () => {
    expect(parseTripDate('2026-12-15')).toEqual({ year: 2026, month: 12, day: 15 });
  });

  it('takes 29 February of a leap year', () => {
    expect(parseTripDate('2028-02-29')).toEqual({ year: 2028, month: 2, day: 29 });
  });

  it.each(['', '2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '15/12/2026', 'tomorrow'])(
    'gives null for "%s", which is no date',
    (value) => {
      expect(parseTripDate(value)).toBeNull();
    },
  );
});

describe('isTripDatePast', () => {
  it('AC7 takes yesterday in Vietnam as past', () => {
    expect(isTripDatePast('2026-12-14', MIDNIGHT_OF_15)).toBe(true);
  });

  it('AC7 takes today in Vietnam, to its last second, and a later day', () => {
    expect(isTripDatePast('2026-12-14', LAST_SECOND_OF_14)).toBe(false);
    expect(isTripDatePast('2027-01-01', LAST_SECOND_OF_14)).toBe(false);
  });

  it('AC7 never takes an empty field as past: the date is optional', () => {
    expect(isTripDatePast('', MIDNIGHT_OF_15)).toBe(false);
  });
});

describe('formatTripDate', () => {
  it('AC6 writes the date as each language does, with the day the guest chose', () => {
    const date = { year: 2026, month: 12, day: 15 };

    expect(
      Object.fromEntries(locales.map((locale) => [locale, formatTripDate(date, locale)])),
    ).toEqual({
      en: '15 Dec 2026',
      vi: '15/12/2026',
      ko: '2026년 12월 15일',
      zh: '2026年12月15日',
      ja: '2026年12月15日',
      fr: '15 décembre 2026',
    });
  });

  it('pads the day and the month in Vietnamese only', () => {
    const date = { year: 2027, month: 1, day: 2 };

    expect(formatTripDate(date, 'vi')).toBe('02/01/2027');
    expect(formatTripDate(date, 'en')).toBe('2 Jan 2027');
  });
});
