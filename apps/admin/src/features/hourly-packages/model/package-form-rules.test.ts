import { describe, expect, it } from 'vitest';

import { type HourlyPackage, type HourlyPackageInput } from '../api/hourly-packages';
import {
  emptyPackage,
  packageErrorsOf,
  packagesInputOf,
  type PackageValues,
  packageValuesOf,
  readPackageName,
  validatePackages,
} from './package-form-rules';

// The rules of the hourly packages of the admin (ADM-TRIP03.7–.10; AC19), the same as HourlyPackageInputRules of the api.

const FULL: HourlyPackage = {
  id: '01970000-0000-7000-8000-000000000801',
  hours: 4,
  kmLimit: 50,
  prices: [
    { vehicleType: 'seat-4', vnd: 800000, extraHourVnd: 150000, extraKmVnd: 8000 },
    { vehicleType: 'seat-7', vnd: 1000000, extraHourVnd: null, extraKmVnd: 10000 },
  ],
};

const NO_PRICE = { vnd: '', extraHourVnd: '', extraKmVnd: '' };

/** A package that is right: 4 hours, 50 km, 800,000 dong for the 4-seat car only. */
function packageWith(change: Partial<PackageValues> = {}): PackageValues {
  return {
    key: 'one',
    hours: '4',
    kmLimit: '50',
    prices: { 'seat-4': { ...NO_PRICE, vnd: '800.000' }, 'seat-7': NO_PRICE },
    ...change,
  };
}

describe('the values of a package in the form', () => {
  it('shows a saved package with its prices in the digit groups of the admin, and an unset price empty', () => {
    expect(packageValuesOf(FULL, 'vi')).toMatchObject({
      hours: '4',
      kmLimit: '50',
      prices: {
        'seat-4': { vnd: '800.000', extraHourVnd: '150.000', extraKmVnd: '8.000' },
        'seat-7': { vnd: '1.000.000', extraHourVnd: '', extraKmVnd: '10.000' },
      },
    });
    expect(packageValuesOf(FULL, 'en').prices['seat-4'].vnd).toBe('800,000');
  });

  it('leaves the fields of a car with no price empty', () => {
    const [seat4] = FULL.prices;

    expect(
      packageValuesOf({ ...FULL, prices: seat4 ? [seat4] : [] }, 'vi').prices['seat-7'],
    ).toEqual(NO_PRICE);
  });

  it('starts a new package empty, each with a key of its own', () => {
    const first = emptyPackage();

    expect(first).toMatchObject({
      hours: '',
      kmLimit: '',
      prices: { 'seat-4': NO_PRICE, 'seat-7': NO_PRICE },
    });
    expect(emptyPackage().key).not.toBe(first.key);
  });
});

describe('the name of a package on the web', () => {
  it('reads the hours and the km once both are right', () => {
    expect(readPackageName({ hours: ' 4 ', kmLimit: '1.000' })).toEqual({ hours: 4, km: 1000 });
  });

  it.each([
    ['', '50'],
    ['4', ''],
    ['25', '50'],
    ['4', '1001'],
  ])('is nothing yet for %j hours and %j km', (hours, kmLimit) => {
    expect(readPackageName({ hours, kmLimit })).toBeNull();
  });
});

describe('the checks of AC19', () => {
  it('finds nothing wrong with the bounds of every field, nor with no package at all', () => {
    const lowest = { vnd: '1000', extraHourVnd: '1.000', extraKmVnd: '1,000' };
    const highest = { vnd: '100000000', extraHourVnd: '100.000.000', extraKmVnd: '100,000,000' };

    expect(
      validatePackages([
        packageWith({ hours: '1', kmLimit: '1', prices: { 'seat-4': lowest, 'seat-7': highest } }),
        packageWith({ hours: '24', kmLimit: '1.000' }),
      ]),
    ).toEqual([]);
    expect(validatePackages([])).toEqual([]);
  });

  it.each(['', '0', '25', '4.5', 'four', '-1'])('refuses %j hours', (hours) => {
    expect(validatePackages([packageWith({ hours })])).toEqual([
      { field: 'packages[0].hours', error: 'hours' },
    ]);
  });

  it.each(['', '0', '1001', '1.001', '50.5'])('refuses a limit of %j km', (kmLimit) => {
    expect(validatePackages([packageWith(), packageWith({ kmLimit })])).toEqual([
      { field: 'packages[1].kmLimit', error: 'kmLimit' },
    ]);
  });

  it.each([
    ['999', 'priceOutOfRange'],
    ['100.000.001', 'priceOutOfRange'],
    ['0', 'priceOutOfRange'],
    ['1500.5', 'priceNotNumber'],
    ['abc', 'priceNotNumber'],
  ])('refuses the price %j, on each of the three prices of a car', (price, error) => {
    for (const part of ['vnd', 'extraHourVnd', 'extraKmVnd'] as const) {
      const prices = {
        'seat-4': { ...NO_PRICE, vnd: '800.000' },
        'seat-7': { ...NO_PRICE, vnd: '900.000', [part]: price },
      };

      expect(validatePackages([packageWith({ prices })])).toEqual([
        { field: `packages[0].prices.seat-7.${part}`, error },
      ]);
    }
  });

  it('refuses a package with no package price, on the one of the 4-seat car', () => {
    const prices = { 'seat-4': NO_PRICE, 'seat-7': NO_PRICE };

    expect(validatePackages([packageWith({ prices })])).toEqual([
      { field: 'packages[0].prices.seat-4.vnd', error: 'priceRequired' },
    ]);
  });

  it('refuses the extra prices of a car with no package price, each on its own field', () => {
    const prices = {
      'seat-4': { ...NO_PRICE, vnd: '800.000' },
      'seat-7': { vnd: ' ', extraHourVnd: '200.000', extraKmVnd: '10.000' },
    };

    expect(validatePackages([packageWith({ prices })])).toEqual([
      { field: 'packages[0].prices.seat-7.extraHourVnd', error: 'extraNeedsPrice' },
      { field: 'packages[0].prices.seat-7.extraKmVnd', error: 'extraNeedsPrice' },
    ]);
  });

  it('says once that a price typed wrong is wrong, not that the package has none', () => {
    const prices = {
      'seat-4': { vnd: 'abc', extraHourVnd: '150.000', extraKmVnd: '' },
      'seat-7': NO_PRICE,
    };

    expect(validatePackages([packageWith({ prices })])).toEqual([
      { field: 'packages[0].prices.seat-4.vnd', error: 'priceNotNumber' },
    ]);
  });

  it('gives every error at once, in the order of the form', () => {
    const prices = {
      'seat-4': NO_PRICE,
      'seat-7': { ...NO_PRICE, extraKmVnd: '999' },
    };

    expect(
      validatePackages([packageWith({ hours: '', kmLimit: '' }), packageWith({ prices })]).map(
        ({ field }) => field,
      ),
    ).toEqual([
      'packages[0].hours',
      'packages[0].kmLimit',
      'packages[1].prices.seat-4.vnd',
      'packages[1].prices.seat-7.extraKmVnd',
    ]);
  });
});

describe('the body of a save', () => {
  it('sends the packages in their order, null for an empty extra price, without a car that has no price', () => {
    const second = packageWith({
      hours: '8',
      kmLimit: '1.000',
      prices: {
        'seat-4': NO_PRICE,
        'seat-7': { vnd: '1.900.000', extraHourVnd: '', extraKmVnd: '12000' },
      },
    });

    expect(packagesInputOf([second, packageWith()])).toEqual([
      {
        hours: 8,
        kmLimit: 1000,
        prices: [{ vehicleType: 'seat-7', vnd: 1900000, extraHourVnd: null, extraKmVnd: 12000 }],
      },
      {
        hours: 4,
        kmLimit: 50,
        prices: [{ vehicleType: 'seat-4', vnd: 800000, extraHourVnd: null, extraKmVnd: null }],
      },
    ]);
  });
});

describe('the errors of a 400 of the api', () => {
  // The 4-seat car of the first package is not in the body, so prices[0] is the 7-seat car.
  const SENT: HourlyPackageInput[] = [
    {
      hours: 4,
      kmLimit: 50,
      prices: [{ vehicleType: 'seat-7', vnd: null, extraHourVnd: 200000, extraKmVnd: null }],
    },
    { hours: 8, kmLimit: 100, prices: [] },
  ];
  const errorsOf = (...fields: string[]) =>
    packageErrorsOf(
      fields.map((field) => ({ field, rejectedValue: 1 })),
      SENT,
    );

  it('go to the fields they name', () => {
    expect(
      errorsOf('packages[0].hours', 'packages[1].kmLimit', 'packages[0].prices[0].extraHourVnd'),
    ).toEqual([
      { field: 'packages[0].hours', error: 'hours' },
      { field: 'packages[1].kmLimit', error: 'kmLimit' },
      { field: 'packages[0].prices.seat-7.extraHourVnd', error: 'priceOutOfRange' },
    ]);
    expect(errorsOf('packages[0].prices[0].vnd')).toEqual([
      { field: 'packages[0].prices.seat-7.vnd', error: 'priceOutOfRange' },
    ]);
  });

  it('put a package price missing beside an extra price on the extra price, as the form does', () => {
    expect(
      packageErrorsOf([{ field: 'packages[0].prices[0].vnd', rejectedValue: null }], SENT),
    ).toEqual([{ field: 'packages[0].prices.seat-7.extraHourVnd', error: 'extraNeedsPrice' }]);
  });

  it('put a package with no package price on the one of the 4-seat car', () => {
    expect(errorsOf('packages[1].prices')).toEqual([
      { field: 'packages[1].prices.seat-4.vnd', error: 'priceRequired' },
    ]);
  });

  it.each([
    'packages',
    'version',
    'packages[0].prices[5].vnd',
    'packages[0].prices[0].vehicleType',
  ])('keep %s, which no field of the form shows, as an error of no field', (field) => {
    expect(errorsOf(field)).toEqual([{ field: null, error: 'invalid' }]);
  });
});
