import { describe, expect, it } from 'vitest';

import contract from '../../../../../e2e/contract/vehicle-types.json';
import enHourlyPackages from './locales/en/hourly-packages.json';
import viHourlyPackages from './locales/vi/hourly-packages.json';

// Epic PCAR-154 (PCAR-178). Admin names the vehicle types in its own strings; web and the api compare theirs with the
// same file, e2e/contract/vehicle-types.json, so a car has one name everywhere.

const CARS = { en: enHourlyPackages.cars, vi: viHourlyPackages.cars };

describe('the names of the vehicle types in admin and in e2e/contract/vehicle-types.json', () => {
  it.each(['en', 'vi'] as const)('are the same in %s, for the same types', (locale) => {
    expect(CARS[locale]).toEqual(
      Object.fromEntries(contract.vehicleTypes.map(({ code, names }) => [code, names[locale]])),
    );
  });
});
