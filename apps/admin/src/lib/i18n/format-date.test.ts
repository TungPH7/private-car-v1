import { describe, expect, it } from 'vitest';

import { formatDay, formatDayTime, VIETNAM_TIME_ZONE } from './format-date';

describe('formatDay', () => {
  it('writes the day as the language of the admin does', () => {
    const moment = new Date(2026, 11, 4, 10, 42).toISOString();

    expect(formatDay(moment, 'vi')).toBe('04/12/2026');
    expect(formatDay(moment, 'en')).toBe('4 Dec 2026');
  });

  it('gives the day of another time zone, such as the one the web writes its dates in', () => {
    // 01:30 of the 27th in Vietnam.
    expect(formatDay('2026-12-26T18:30:00Z', 'vi', VIETNAM_TIME_ZONE)).toBe('27/12/2026');
  });
});

describe('formatDayTime', () => {
  it('adds the local time of the device on a 24-hour clock', () => {
    const moment = new Date(2026, 11, 24, 17, 5).toISOString();

    expect(formatDayTime(moment, 'vi')).toBe('24/12/2026 17:05');
    expect(formatDayTime(moment, 'en')).toBe('24 Dec 2026 17:05');
  });
});
