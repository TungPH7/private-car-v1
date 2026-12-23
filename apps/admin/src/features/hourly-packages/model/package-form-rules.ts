import { type ApiFieldError } from '@/features/places/api/places';
import { type VehicleType, VEHICLE_TYPES } from '@/features/routes/api/routes';
import {
  formatWholeNumber,
  isBlank,
  numberOf,
  readPrice,
  readWholeNumber,
  ROUTE_LIMITS,
} from '@/features/routes/model/route-form-schema';
import { type Locale } from '@/lib/i18n/config';

import {
  type HourlyPackage,
  type HourlyPackageInput,
  type HourlyPackagePriceInput,
} from '../api/hourly-packages';

// The rules of the hourly packages of the admin (ADM-TRIP03.7–.10; AC19), framework-free: the values of the form, their
// checks, the body of PUT made from them, and the field errors of a 400 of the api. The api checks the same rules
// (HourlyPackageInputRules of PCAR-131):
// - the hours, 1 to 24, and the limit of km, 1 to 1,000, both whole numbers;
// - each price a whole number of 1,000 to 100,000,000 dong, as those of a route, or empty;
// - at least one package price in each package, and a package price for each car that has an extra price.

export const PACKAGE_LIMITS = {
  /** The most packages the api saves. */
  packages: 30,
  hours: { min: 1, max: 24 },
  kmLimit: { min: 1, max: 1000 },
  priceVnd: ROUTE_LIMITS.priceVnd,
} as const;

/** The three prices of a car in a package, in the order of the form (ADM-TRIP03.9). */
export const PRICE_PARTS = ['vnd', 'extraHourVnd', 'extraKmVnd'] as const;
export type PricePart = (typeof PRICE_PARTS)[number];
const EXTRA_PARTS = ['extraHourVnd', 'extraKmVnd'] as const satisfies readonly PricePart[];

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const PACKAGE_ERROR = {
  hours: 'hours',
  kmLimit: 'kmLimit',
  priceNotNumber: 'priceNotNumber',
  priceOutOfRange: 'priceOutOfRange',
  /** The package has no package price at all: said on the one of the first car. */
  priceRequired: 'priceRequired',
  /** An extra price with no package price for its car: said on the extra price. */
  extraNeedsPrice: 'extraNeedsPrice',
  /** A field the form does not show: said in the error summary only. */
  invalid: 'invalid',
} as const;

export type PackageErrorCode = (typeof PACKAGE_ERROR)[keyof typeof PACKAGE_ERROR];

/** A field of the form; a price is named by its car, where the api names it by its place in the body. */
export type PackageField =
  | `packages[${number}].${'hours' | 'kmLimit'}`
  | `packages[${number}].prices.${VehicleType}.${PricePart}`;

export interface PackageFieldError {
  /** The wrong field, or null for one the form does not show. */
  field: PackageField | null;
  error: PackageErrorCode;
}

/** The text of the three price fields of a car; '' for no price. */
export type PriceValues = Record<PricePart, string>;

/** A package as the admin types it: `key` keeps its block, and the focus in it, when the packages move. */
export interface PackageValues {
  key: string;
  hours: string;
  kmLimit: string;
  prices: Record<VehicleType, PriceValues>;
}

let packageCount = 0;

function newKey(): string {
  packageCount += 1;
  return `package-${String(packageCount)}`;
}

/** The package "Thêm gói" adds, every field empty (ADM-TRIP03.5). */
export function emptyPackage(): PackageValues {
  const none: PriceValues = { vnd: '', extraHourVnd: '', extraKmVnd: '' };
  return { key: newKey(), hours: '', kmLimit: '', prices: { 'seat-4': none, 'seat-7': none } };
}

/** The fields of a saved package, its prices in the digit groups of `locale`, the language of the admin. */
export function packageValuesOf(saved: HourlyPackage, locale: Locale): PackageValues {
  const textOf = (vnd: number | null | undefined) =>
    vnd == null ? '' : formatWholeNumber(vnd, locale);
  const pricesOf = (vehicleType: VehicleType): PriceValues => {
    const price = saved.prices.find((candidate) => candidate.vehicleType === vehicleType);
    return {
      vnd: textOf(price?.vnd),
      extraHourVnd: textOf(price?.extraHourVnd),
      extraKmVnd: textOf(price?.extraKmVnd),
    };
  };
  return {
    key: newKey(),
    hours: String(saved.hours),
    kmLimit: formatWholeNumber(saved.kmLimit, locale),
    prices: { 'seat-4': pricesOf('seat-4'), 'seat-7': pricesOf('seat-7') },
  };
}

/** The number of a field when it is a whole number within its bounds, or null. */
function within(text: string, { min, max }: { min: number; max: number }): number | null {
  const read = readWholeNumber(text);
  return read.status === 'valid' && read.value >= min && read.value <= max ? read.value : null;
}

/** The hours and the km that name a package on the web (ADM-TRIP03.13), or null until both are right. */
export function readPackageName({
  hours,
  kmLimit,
}: Pick<PackageValues, 'hours' | 'kmLimit'>): { hours: number; km: number } | null {
  const readHours = within(hours, PACKAGE_LIMITS.hours);
  const km = within(kmLimit, PACKAGE_LIMITS.kmLimit);
  return readHours === null || km === null ? null : { hours: readHours, km };
}

function priceError(price: PriceValues, part: PricePart): PackageErrorCode | null {
  const read = readPrice(price[part]);
  if (read.status === 'notNumber') return PACKAGE_ERROR.priceNotNumber;
  if (read.status === 'outOfRange') return PACKAGE_ERROR.priceOutOfRange;
  if (part !== 'vnd' && read.status === 'valid' && isBlank(price.vnd))
    return PACKAGE_ERROR.extraNeedsPrice;
  return null;
}

/** What is wrong with the packages, one error per field, in the order of the form; empty when nothing is. */
export function validatePackages(packages: readonly PackageValues[]): PackageFieldError[] {
  return packages.flatMap((one, index): PackageFieldError[] => {
    const errors: PackageFieldError[] = [];
    if (within(one.hours, PACKAGE_LIMITS.hours) === null)
      errors.push({ field: `packages[${index}].hours`, error: PACKAGE_ERROR.hours });
    if (within(one.kmLimit, PACKAGE_LIMITS.kmLimit) === null)
      errors.push({ field: `packages[${index}].kmLimit`, error: PACKAGE_ERROR.kmLimit });

    if (VEHICLE_TYPES.every((vehicleType) => isBlank(one.prices[vehicleType].vnd)))
      errors.push(noPriceError(index));
    for (const vehicleType of VEHICLE_TYPES)
      for (const part of PRICE_PARTS) {
        const error = priceError(one.prices[vehicleType], part);
        if (error)
          errors.push({ field: `packages[${index}].prices.${vehicleType}.${part}`, error });
      }
    return errors;
  });
}

/** ADM-TRIP03.10: a package with no package price is wrong in the group of the first car, on its package price. */
function noPriceError(index: number): PackageFieldError {
  return {
    field: `packages[${index}].prices.${VEHICLE_TYPES[0]}.vnd`,
    error: PACKAGE_ERROR.priceRequired,
  };
}

/** The packages of the body of PUT, from values validatePackages found nothing wrong with. */
export function packagesInputOf(packages: readonly PackageValues[]): HourlyPackageInput[] {
  const priceOf = (text: string): number | null => {
    const read = readPrice(text);
    return read.status === 'valid' ? read.value : null;
  };
  return packages.map(({ hours, kmLimit, prices }) => ({
    hours: numberOf(hours),
    kmLimit: numberOf(kmLimit),
    // A car with no price in this package is left out.
    prices: VEHICLE_TYPES.flatMap((vehicleType): HourlyPackagePriceInput[] => {
      const price = prices[vehicleType];
      if (PRICE_PARTS.every((part) => isBlank(price[part]))) return [];
      return [
        {
          vehicleType,
          vnd: priceOf(price.vnd),
          extraHourVnd: priceOf(price.extraHourVnd),
          extraKmVnd: priceOf(price.extraKmVnd),
        },
      ];
    }),
  }));
}

const GENERAL_FIELD = /^packages\[(\d+)\]\.(hours|kmLimit)$/;
const PRICES_FIELD = /^packages\[(\d+)\]\.prices$/;
const PRICE_FIELD = /^packages\[(\d+)\]\.prices\[(\d+)\]\.(vnd|extraHourVnd|extraKmVnd)$/;

function errorsOf(
  { field, rejectedValue }: ApiFieldError,
  sent: readonly HourlyPackageInput[],
): PackageFieldError[] {
  const general = GENERAL_FIELD.exec(field);
  if (general) {
    const name = general[2] === 'hours' ? 'hours' : 'kmLimit';
    return [{ field: `packages[${Number(general[1])}].${name}`, error: PACKAGE_ERROR[name] }];
  }

  const prices = PRICES_FIELD.exec(field);
  if (prices) return [noPriceError(Number(prices[1]))];

  const price = PRICE_FIELD.exec(field);
  const index = Number(price?.[1]);
  const input = sent[index]?.prices[Number(price?.[2])];
  const part = PRICE_PARTS.find((candidate) => candidate === price?.[3]);
  if (input === undefined || part === undefined)
    return [{ field: null, error: PACKAGE_ERROR.invalid }];
  const at = (name: PricePart, error: PackageErrorCode): PackageFieldError => ({
    field: `packages[${index}].prices.${input.vehicleType}.${name}`,
    error,
  });
  // The api says a missing package price on the package price; the design says it on the extra price (ADM-TRIP03.9).
  if (part === 'vnd' && rejectedValue == null)
    return EXTRA_PARTS.filter((extra) => input[extra] !== null).map((extra) =>
      at(extra, PACKAGE_ERROR.extraNeedsPrice),
    );
  return [at(part, PACKAGE_ERROR.priceOutOfRange)];
}

/**
 * The field errors of a 400 VALIDATION_FAILED, in the terms of the form. `sent` is the body the api refused, which names
 * the car of each price. The form checks the same rules before it sends, so these are for a rule only the api has.
 */
export function packageErrorsOf(
  errors: readonly ApiFieldError[],
  sent: readonly HourlyPackageInput[],
): PackageFieldError[] {
  return errors.flatMap((error) => errorsOf(error, sent));
}
