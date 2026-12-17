import { describe, expect, it } from 'vitest';

import {
  isPickupTimePast,
  parsePickupTime,
  vietnamNow,
} from '~/features/message-bar/model/pickup-time';

// The pickup time of the message bar (USR-HOME01.26, AC7 of PCAR-52): the time at the place of pickup, Vietnam time,
// whatever the time zone of the device of the guest. 2026-12-15T01:30:00Z is 08:30 in Vietnam (UTC+7, no summer time).
const NOW = Date.UTC(2026, 11, 15, 1, 30, 0);

describe('vietnamNow', () => {
  it('writes the time of Vietnam as a datetime-local value, to the minute', () => {
    expect(vietnamNow(NOW)).toBe('2026-12-15T08:30');
  });

  it('turns to the next day in Vietnam while it is still the day before in UTC', () => {
    expect(vietnamNow(Date.UTC(2026, 11, 31, 17, 5, 59))).toBe('2027-01-01T00:05');
  });
});

describe('parsePickupTime', () => {
  it('splits a datetime-local value into numbers, with no Date of the device', () => {
    expect(parsePickupTime('2026-12-15T08:00')).toEqual({
      year: 2026,
      month: 12,
      day: 15,
      hour: 8,
      minute: 0,
    });
  });

  it('takes a value with seconds, and leaves the seconds out', () => {
    expect(parsePickupTime('2026-12-15T08:00:30')).toEqual({
      year: 2026,
      month: 12,
      day: 15,
      hour: 8,
      minute: 0,
    });
  });

  it.each([
    '',
    '2026-12-15',
    '15/12/2026 08:00',
    '2026-13-01T08:00',
    '2026-02-30T08:00',
    '2026-12-15T24:00',
  ])('gives null for "%s", which is no date and time', (value) => {
    expect(parsePickupTime(value)).toBeNull();
  });

  it('takes 29 February of a leap year only', () => {
    expect(parsePickupTime('2028-02-29T10:00')).not.toBeNull();
    expect(parsePickupTime('2027-02-29T10:00')).toBeNull();
  });
});

describe('isPickupTimePast', () => {
  it('is past a minute before now in Vietnam', () => {
    expect(isPickupTimePast('2026-12-15T08:29', NOW)).toBe(true);
  });

  it('is not past at this very minute in Vietnam, the min of the picker', () => {
    expect(isPickupTimePast('2026-12-15T08:30', NOW)).toBe(false);
  });

  it('is not past later the same day', () => {
    expect(isPickupTimePast('2026-12-15T21:00', NOW)).toBe(false);
  });

  it('reads the value as Vietnam time, not UTC: 08:00 is past at 08:30 in Vietnam, though 01:30 UTC', () => {
    expect(isPickupTimePast('2026-12-15T08:00', NOW)).toBe(true);
  });

  it('is never past when empty, as the field may stay empty (AC6)', () => {
    expect(isPickupTimePast('', NOW)).toBe(false);
  });

  it('is never past when the value is no date and time', () => {
    expect(isPickupTimePast('not a time', NOW)).toBe(false);
  });
});
