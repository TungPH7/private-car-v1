import { describe, expect, it } from 'vitest';

import { daysInMonth, ENGLISH_MONTHS } from '~/lib/date/calendar';

describe('daysInMonth', () => {
  it.each([
    [2026, 12, 31],
    [2026, 4, 30],
    [2027, 2, 28],
    [2028, 2, 29],
    [2100, 2, 28],
  ])('%i-%i has %i days', (year, month, days) => {
    expect(daysInMonth(year, month)).toBe(days);
  });
});

describe('ENGLISH_MONTHS', () => {
  it('has the twelve months in their order', () => {
    expect(ENGLISH_MONTHS).toHaveLength(12);
    expect(ENGLISH_MONTHS[0]).toBe('Jan');
    expect(ENGLISH_MONTHS[11]).toBe('Dec');
  });
});
