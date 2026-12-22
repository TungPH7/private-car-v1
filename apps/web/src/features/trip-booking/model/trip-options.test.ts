import { describe, expect, it } from 'vitest';

import { tourOption } from '~/features/trip-booking/model/trip-options';
import { type RoutePrice } from '~/lib/routes/route-schema';

// What the WhatsApp form of a tour books (Epic PCAR-104, USR-TRIP02.19; AC7): the tour, and only the cars it has a
// price for, the 4-seat car before the 7-seat car.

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
