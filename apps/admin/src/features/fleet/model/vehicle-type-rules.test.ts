import { describe, expect, it } from 'vitest';

import { SEAT_4, SEAT_7 } from '@/testing/api-fixtures';

import { type AdminVehicleType } from '../api/vehicle-types';
import {
  hasChanges,
  validateVehicleType,
  vehicleTypeFieldErrorsOf,
  vehicleTypeFormOf,
  type VehicleTypeFormValues,
  vehicleTypeInputOf,
} from './vehicle-type-rules';

// The rules of the form of a vehicle type (ADM-FLT02; AC13 of PCAR-154).

const saved = vehicleTypeFormOf(SEAT_4 as AdminVehicleType);

function valuesWith(change: Partial<VehicleTypeFormValues>): VehicleTypeFormValues {
  return { ...saved, ...change };
}

function withModel(locale: 'en' | 'fr', text: string) {
  return valuesWith({ models: { ...saved.models, [locale]: text } });
}

describe('the form of a vehicle type', () => {
  it('opens on what is saved, and is empty where nothing is', () => {
    expect(saved).toEqual({
      models: {
        en: 'Toyota Vios or similar',
        vi: 'Toyota Vios hoặc tương đương',
        ko: '',
        zh: '',
        ja: '',
        fr: 'Toyota Vios ou similaire',
      },
      largeSuitcases: '2',
      smallBags: '1',
      amenities: ['air-conditioning', 'wifi'],
    });
    expect(vehicleTypeFormOf(SEAT_7 as AdminVehicleType)).toEqual({
      models: { en: '', vi: '', ko: '', zh: '', ja: '', fr: '' },
      largeSuitcases: '',
      smallBags: '',
      amenities: [],
    });
  });

  it('AC13 has no error with an English model and whole numbers from 0 to 9', () => {
    expect(validateVehicleType(saved)).toEqual([]);
    expect(validateVehicleType(valuesWith({ largeSuitcases: '0', smallBags: ' 9 ' }))).toEqual([]);
  });

  it.each(['', '   ', '\t'])('AC13 needs an English model, and %j is none', (text) => {
    expect(validateVehicleType(withModel('en', text))).toEqual([
      { field: 'models.en', locale: 'en', error: 'modelRequired' },
    ]);
  });

  it('lets another language have no model', () => {
    expect(validateVehicleType(withModel('fr', ' '))).toEqual([]);
  });

  it('AC13 refuses a model of more than 120 characters, counted as the api does', () => {
    expect(validateVehicleType(withModel('fr', ` ${'🚗'.repeat(120)} `))).toEqual([]);
    expect(validateVehicleType(withModel('fr', 'a'.repeat(121)))).toEqual([
      { field: 'models.fr', locale: 'fr', error: 'modelTooLong' },
    ]);
  });

  it.each(['', '10', '-1', '1.5', '2 3', 'two', '٣'])(
    'AC13 refuses %j as a number of bags',
    (text) => {
      expect(validateVehicleType(valuesWith({ largeSuitcases: text, smallBags: text }))).toEqual([
        { field: 'largeSuitcases', locale: null, error: 'bagsOutOfRange' },
        { field: 'smallBags', locale: null, error: 'bagsOutOfRange' },
      ]);
    },
  );
});

describe('what changed in the form', () => {
  it('is nothing until a field differs', () => {
    expect(hasChanges(saved, saved)).toBe(false);
    expect(hasChanges(withModel('fr', 'Autre'), saved)).toBe(true);
    expect(hasChanges(valuesWith({ largeSuitcases: '3' }), saved)).toBe(true);
    expect(hasChanges(valuesWith({ smallBags: '3' }), saved)).toBe(true);
    expect(hasChanges(valuesWith({ amenities: ['wifi'] }), saved)).toBe(true);
    expect(hasChanges(valuesWith({ amenities: ['wifi', 'child-seat'] }), saved)).toBe(true);
  });

  it('does not count the order of the amenities', () => {
    expect(hasChanges(valuesWith({ amenities: ['wifi', 'air-conditioning'] }), saved)).toBe(false);
  });
});

describe('the body of a save', () => {
  it('has trimmed texts on one line, null for a language with none, and numbers', () => {
    const values = {
      models: { ...saved.models, en: '  Kia\tMorning ', fr: '  ' },
      largeSuitcases: ' 3',
      smallBags: '0',
      amenities: [],
    } satisfies VehicleTypeFormValues;

    expect(vehicleTypeInputOf(values, 'image-1', 4)).toEqual({
      imageId: 'image-1',
      models: {
        en: 'Kia Morning',
        vi: 'Toyota Vios hoặc tương đương',
        ko: null,
        zh: null,
        ja: null,
        fr: null,
      },
      largeSuitcases: 3,
      smallBags: 0,
      amenities: [],
      version: 4,
    });
  });
});

describe('the field errors of a 400 of the api', () => {
  it('AC13 go to the fields of the form', () => {
    const errorOf = (field: string, rejectedValue: unknown) => ({
      field,
      rejectedValue,
      message: 'wrong',
    });

    expect(
      vehicleTypeFieldErrorsOf([
        errorOf('models.en', null),
        errorOf('models.en', ' '),
        errorOf('models.fr', 'a'.repeat(121)),
        errorOf('largeSuitcases', 10),
        errorOf('smallBags', null),
        errorOf('imageId', 'x'),
      ]),
    ).toEqual([
      { field: 'models.en', locale: 'en', error: 'modelRequired' },
      { field: 'models.en', locale: 'en', error: 'modelRequired' },
      { field: 'models.fr', locale: 'fr', error: 'modelTooLong' },
      { field: 'largeSuitcases', locale: null, error: 'bagsOutOfRange' },
      { field: 'smallBags', locale: null, error: 'bagsOutOfRange' },
      { field: 'imageId', locale: null, error: 'image' },
    ]);
  });

  it.each(['version', 'amenities', 'models', 'models.xx', 'models.toString'])(
    'are of no field for %s, which the form cannot send wrong',
    (field) => {
      expect(vehicleTypeFieldErrorsOf([{ field, rejectedValue: null, message: 'wrong' }])).toEqual([
        { field: null, locale: null, error: 'invalid' },
      ]);
    },
  );
});
