import { describe, expect, it } from 'vitest';

import { formatClockTime } from './format-time';

describe('formatClockTime', () => {
  it('gives the local time of the device as HH:mm, on a 24-hour clock', () => {
    const saved = new Date(2026, 11, 6, 9, 5).toISOString();

    expect(formatClockTime(saved, 'vi')).toBe('09:05');
    expect(formatClockTime(saved, 'en')).toBe('09:05');
  });

  it('keeps the afternoon on the 24-hour clock in English too', () => {
    expect(formatClockTime(new Date(2026, 11, 6, 17, 42).toISOString(), 'en')).toBe('17:42');
  });
});
