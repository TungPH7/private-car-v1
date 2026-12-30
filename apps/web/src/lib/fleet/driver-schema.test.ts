// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { driverListResponseSchema, homePlaces } from '~/lib/fleet/driver-schema';
import { DEMO_AN, DEMO_BINH, DEMO_CHI } from '~/testing/drivers';

// The answer of `GET /api/v1/drivers?locale=` as the web takes it (API Contract "Tài xế công khai" of the plan of
// PCAR-154): only the drivers who show, and an empty list when no one does, which is no error (AC8).

const listOf = (...drivers: unknown[]) => ({ locale: 'fr', drivers });

describe('driverListResponseSchema', () => {
  it('AC6 takes the drivers in the order of the api', () => {
    const response = listOf(DEMO_CHI, DEMO_AN, DEMO_BINH);

    expect(driverListResponseSchema.parse(response)).toEqual(response);
  });

  it('AC8 takes an empty list', () => {
    expect(driverListResponseSchema.parse(listOf())).toEqual({ locale: 'fr', drivers: [] });
  });

  it('AC17 leaves out a field the contract does not have, such as the day of the consent', () => {
    const { drivers } = driverListResponseSchema.parse(
      listOf({ ...DEMO_AN, consentedOn: '2026-12-01', version: 3 }),
    );

    expect(drivers).toEqual([DEMO_AN]);
  });

  it.each([
    ['a home the web has no name for', { homePlace: 'sai-gon' }],
    ['a language the web does not have', { languages: ['de'] }],
    ['a photo key that is no path of the web', { photo: { key: '../x', width: 1, height: 1 } }],
    ['a driver with no photo', { photo: null }],
    ['a year that is no whole number', { drivingSince: 2012.5 }],
    ['a highlight with no language', { highlight: { text: 'Hello' } }],
    ['a missing introduction', { introduction: null }],
  ])('refuses %s', (_, change) => {
    expect(driverListResponseSchema.safeParse(listOf({ ...DEMO_AN, ...change })).success).toBe(
      false,
    );
  });

  it('knows the five places a driver lives in', () => {
    expect(homePlaces).toEqual(['da-nang', 'hoi-an', 'hue', 'quang-tri', 'quang-binh']);
  });
});
