// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { amenities, vehicleTypeListResponseSchema } from '~/lib/fleet/vehicle-type-schema';
import { carOf, COMPLETE_CAR, EMPTY_CAR } from '~/testing/vehicle-types';

// The answer of `GET /api/v1/vehicle-types?locale=` as the web takes it (API Contract "Loại xe công khai" of the plan of
// PCAR-154): a type the admin has not filled in yet has nulls and an empty list, which is no error (AC3).

const listOf = (...vehicleTypes: unknown[]) => ({ locale: 'vi', vehicleTypes });

describe('vehicleTypeListResponseSchema', () => {
  it('AC1 takes a type with everything, and AC3 a type with nothing but its name, its seats and its passengers', () => {
    const response = listOf(COMPLETE_CAR, EMPTY_CAR);

    expect(vehicleTypeListResponseSchema.parse(response)).toEqual(response);
  });

  it('leaves out a field the contract does not have', () => {
    const { vehicleTypes } = vehicleTypeListResponseSchema.parse(
      listOf({ ...COMPLETE_CAR, version: 3 }),
    );

    expect(vehicleTypes[0]).not.toHaveProperty('version');
  });

  it('takes no suitcase at all as a number, not as a missing one', () => {
    const { vehicleTypes } = vehicleTypeListResponseSchema.parse(
      listOf(carOf({ largeSuitcases: 0, smallBags: 0 })),
    );

    expect(vehicleTypes[0]).toMatchObject({ largeSuitcases: 0, smallBags: 0 });
  });

  it.each([
    ['a type the web has no name for', { code: 'seat-16' }],
    ['an amenity the web has no name for', { amenities: ['minibar'] }],
    ['a number of suitcases below zero', { largeSuitcases: -1 }],
    ['a car for no passenger', { passengers: 0 }],
    ['an image key that is no path of the web', { image: { key: '../x', width: 1, height: 1 } }],
    ['a model in a language the web does not have', { model: { text: 'Vios', locale: 'de' } }],
  ])('refuses %s', (_, change) => {
    expect(
      vehicleTypeListResponseSchema.safeParse(listOf({ ...COMPLETE_CAR, ...change })).success,
    ).toBe(false);
  });

  it('knows the amenities in the order of the contract', () => {
    expect(amenities).toEqual([
      'air-conditioning',
      'bottled-water',
      'phone-charger',
      'wifi',
      'child-seat',
    ]);
  });
});

describe('the cars of the tests and e2e/contract/vehicle-types.json', () => {
  it('have the passengers of the contract', () => {
    const contract = JSON.parse(
      readFileSync(
        resolve(import.meta.dirname, '../../../../../e2e/contract/vehicle-types.json'),
        'utf8',
      ),
    ) as { vehicleTypes: { code: string; passengers: number }[] };

    expect([COMPLETE_CAR, EMPTY_CAR].map(({ code, passengers }) => ({ code, passengers }))).toEqual(
      contract.vehicleTypes.map(({ code, passengers }) => ({ code, passengers })),
    );
  });
});
