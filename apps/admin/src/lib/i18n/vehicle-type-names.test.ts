/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import enHourlyPackages from './locales/en/hourly-packages.json';
import viHourlyPackages from './locales/vi/hourly-packages.json';

// Epic PCAR-154 (PCAR-178). Admin names the vehicle types in its own strings; web and the api compare theirs with the
// same file, e2e/contract/vehicle-types.json, so a car has one name everywhere. The file is read from disk when the
// test runs, never imported: the image of the admin builds src without e2e/ (PCAR-200).

const CARS = { en: enHourlyPackages.cars, vi: viHourlyPackages.cars };

interface VehicleTypes {
  vehicleTypes: { code: string; names: Record<keyof typeof CARS, string> }[];
}

const { vehicleTypes } = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../../e2e/contract/vehicle-types.json'),
    'utf8',
  ),
) as VehicleTypes;

describe('the names of the vehicle types in admin and in e2e/contract/vehicle-types.json', () => {
  it.each(['en', 'vi'] as const)('are the same in %s, for the same types', (locale) => {
    expect(CARS[locale]).toEqual(
      Object.fromEntries(vehicleTypes.map(({ code, names }) => [code, names[locale]])),
    );
  });
});
