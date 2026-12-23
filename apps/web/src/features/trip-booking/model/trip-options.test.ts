import { describe, expect, it } from 'vitest';

import { packageOptions, tourOption } from '~/features/trip-booking/model/trip-options';
import { type RoutePrice } from '~/lib/routes/route-schema';
import { type HourlyPackage } from '~/lib/tours/tour-schema';

// What the WhatsApp form of a tour books (Epic PCAR-104, USR-TRIP02.19; AC7): the tour, and only the cars it has a
// price for, the 4-seat car before the 7-seat car. And what the form of the hourly car hire books (USR-TRIP03.15, .19;
// AC12): the packages in the order of the admin, each with the cars it has a price for.

const FOUR: RoutePrice = { vehicleType: 'seat-4', vnd: 700_000 };
const SEVEN: RoutePrice = { vehicleType: 'seat-7', vnd: 800_000 };

const tour = (prices: readonly RoutePrice[]) => ({
  name: 'Huế City Tour – 3 Điểm',
  nameEn: 'Hue City Tour – 3 Sites',
  prices,
});

describe('tourOption', () => {
  it('AC7 has both cars of a tour with two prices, the 4-seat car first', () => {
    expect(tourOption(tour([SEVEN, FOUR])).vehicleTypes).toEqual(['seat-4', 'seat-7']);
  });

  it.each([
    ['seat-4', FOUR],
    ['seat-7', SEVEN],
  ] as const)('AC7 has only %s when the tour has no other price', (vehicleType, price) => {
    expect(tourOption(tour([price])).vehicleTypes).toEqual([vehicleType]);
  });

  it('AC6 keeps the name of the page and the English one, or none', () => {
    expect(tourOption(tour([FOUR])).subject).toEqual({
      kind: 'tour',
      name: 'Huế City Tour – 3 Điểm',
      nameEn: 'Hue City Tour – 3 Sites',
    });
    expect(tourOption({ ...tour([FOUR]), nameEn: null }).subject).toMatchObject({ nameEn: null });
  });
});

describe('packageOptions', () => {
  const NO_EXTRAS = { extraHourVnd: null, extraKmVnd: null };
  const EIGHT_HOURS: HourlyPackage = {
    id: 'package-8-hours',
    hours: 8,
    kmLimit: 100,
    prices: [{ vehicleType: 'seat-4', vnd: 1_300_000, ...NO_EXTRAS }],
  };
  const FOUR_HOURS: HourlyPackage = {
    id: 'package-4-hours',
    hours: 4,
    kmLimit: 50,
    prices: [
      { ...FOUR, ...NO_EXTRAS },
      { ...SEVEN, ...NO_EXTRAS },
    ],
  };

  it('AC12 has one option per package, in the order of the admin, with only the cars the package has a price for', () => {
    expect(packageOptions([EIGHT_HOURS, FOUR_HOURS])).toEqual([
      { subject: { kind: 'package', hours: 8, km: 100 }, vehicleTypes: ['seat-4'] },
      { subject: { kind: 'package', hours: 4, km: 50 }, vehicleTypes: ['seat-4', 'seat-7'] },
    ]);
  });

  it('AC11 has no option with no package', () => {
    expect(packageOptions([])).toEqual([]);
  });
});
