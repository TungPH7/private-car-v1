import { describe, expect, it } from 'vitest';

import { vietnamDay } from '~/lib/date/vietnam-day';

describe('vietnamDay', () => {
  it.each([
    ['2026-12-26T16:59:59Z', '2026-12-26'],
    ['2026-12-26T17:00:00Z', '2026-12-27'],
    ['2027-01-05T00:00:00Z', '2027-01-05'],
  ])('writes the day of %s in Vietnam as %s', (moment, day) => {
    expect(vietnamDay(new Date(moment))).toBe(day);
    expect(vietnamDay(Date.parse(moment))).toBe(day);
  });
});
