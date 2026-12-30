/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { VEHICLE_TYPE_NAMES } from './vehicle-type-names';

// AC12 of PCAR-154: the form shows the name of each car as the web says it, in the six languages. The names of the three
// apps are those of e2e/contract/vehicle-types.json, read from disk when the test runs and never imported: the image of
// the admin builds src without e2e/ (PCAR-200).

const { vehicleTypes } = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../../../e2e/contract/vehicle-types.json'),
    'utf8',
  ),
) as { vehicleTypes: { code: string; names: Record<string, string> }[] };

describe('the names of the vehicle types on the web', () => {
  it('AC12 are those of e2e/contract/vehicle-types.json, in every language', () => {
    expect(VEHICLE_TYPE_NAMES).toEqual(
      Object.fromEntries(vehicleTypes.map(({ code, names }) => [code, names])),
    );
  });
});
