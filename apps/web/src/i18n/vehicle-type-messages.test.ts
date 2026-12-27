// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '../../messages/en.json';
import fr from '../../messages/fr.json';
import ja from '../../messages/ja.json';
import ko from '../../messages/ko.json';
import vi from '../../messages/vi.json';
import zh from '../../messages/zh.json';

// Epic PCAR-154 (PCAR-178). The number of passengers of a car is a column of the api, while the route pages say it in
// their own words, and admin shows the names of the types too. The three apps compare theirs with one file,
// e2e/contract/vehicle-types.json, so none of them can change alone.

const MESSAGES = { en, vi, ko, zh, ja, fr };
type Locale = keyof typeof MESSAGES;

interface VehicleTypes {
  vehicleTypes: { code: 'seat-4' | 'seat-7'; passengers: number; names: Record<Locale, string> }[];
}

const { vehicleTypes } = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../../e2e/contract/vehicle-types.json'), 'utf8'),
) as VehicleTypes;

const cases = vehicleTypes.flatMap((type) =>
  (Object.keys(MESSAGES) as Locale[]).map((locale) => ({ ...type, locale })),
);

describe('the vehicle types of the messages and of e2e/contract/vehicle-types.json', () => {
  it('covers the two types in the six languages', () => {
    expect(cases).toHaveLength(12);
  });

  it.each(cases)('$code in $locale has the name of the contract', ({ code, locale, names }) => {
    const { offer } = MESSAGES[locale].RoutePage;

    expect(offer[code].name).toBe(names[locale]);
  });

  it.each(cases)('$code in $locale fits $passengers passengers', ({ code, locale, passengers }) => {
    const { fits, offer } = MESSAGES[locale].RoutePage;

    expect(fits[code].match(/\d+/g)).toEqual([String(passengers)]);
    expect(offer[code].description).toContain(fits[code]);
  });
});
