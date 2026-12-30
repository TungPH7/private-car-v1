// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { drivingYears } from '~/features/fleet/model/driving-years';

// Epic PCAR-154 (AC7, NFR4): the years a driver has driven, the year it is now in Vietnam less the year they started.
// Vietnam is at UTC+7, so its new year starts at 17:00 UTC on 31 December.

describe('drivingYears', () => {
  it('AC7 is 15 in 2027 for a driver since 2012', () => {
    expect(drivingYears(2012, new Date('2027-06-15T05:00:00Z'))).toBe(15);
  });

  it('NFR4 grows at midnight of the new year in Vietnam, not in UTC', () => {
    expect(drivingYears(2012, new Date('2026-12-31T16:59:59Z'))).toBe(14);
    expect(drivingYears(2012, new Date('2026-12-31T17:00:00Z'))).toBe(15);
    expect(drivingYears(2012, Date.parse('2027-01-01T00:00:00Z'))).toBe(15);
  });
});
