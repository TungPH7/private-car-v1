import { describe, expect, it } from 'vitest';

import { carFromPrice } from '~/features/fleet/model/car-from-price';
import { type RoutePrice } from '~/lib/routes/route-schema';

// Epic PCAR-154, Story PCAR-179. The "From" price of a car on /cars (USR-FLT01.7, AC2): the lowest of the prices of its
// vehicle type among the visible routes, in VND.

const routeWith = (...prices: RoutePrice[]) => ({ prices });

const ROUTES = [
  routeWith({ vehicleType: 'seat-4', vnd: 1_200_000 }, { vehicleType: 'seat-7', vnd: 1_500_000 }),
  routeWith({ vehicleType: 'seat-4', vnd: 350_000 }),
  routeWith({ vehicleType: 'seat-4', vnd: 900_000 }, { vehicleType: 'seat-7', vnd: 450_000 }),
];

describe('carFromPrice', () => {
  it('AC2 is the lowest price of the vehicle type among the routes', () => {
    expect(carFromPrice(ROUTES, 'seat-4')).toBe(350_000);
    expect(carFromPrice(ROUTES, 'seat-7')).toBe(450_000);
  });

  it('AC2 has no price when no route has one for the vehicle type', () => {
    expect(carFromPrice([routeWith({ vehicleType: 'seat-4', vnd: 1 })], 'seat-7')).toBeNull();
    expect(carFromPrice([], 'seat-4')).toBeNull();
  });
});
