import type { VehicleTypeDetails } from '~/lib/fleet/vehicle-type-schema';

// Two vehicle types for the tests, as `GET /api/v1/vehicle-types?locale=` gives them (Epic PCAR-154): one the admin has
// filled in, and one it has never saved, as on Staging and Production at first (AC3).

export const COMPLETE_CAR: VehicleTypeDetails = {
  code: 'seat-4',
  seats: 4,
  passengers: 3,
  image: { key: 'a'.repeat(32), width: 1280, height: 720 },
  model: { text: 'Toyota Vios, Hyundai Accent or similar', locale: 'en' },
  largeSuitcases: 2,
  smallBags: 1,
  amenities: ['air-conditioning', 'bottled-water', 'phone-charger', 'wifi', 'child-seat'],
};

export const EMPTY_CAR: VehicleTypeDetails = {
  code: 'seat-7',
  seats: 7,
  passengers: 6,
  image: null,
  model: null,
  largeSuitcases: null,
  smallBags: null,
  amenities: [],
};

/** The car with everything, but for what a test changes. */
export function carOf(changes: Partial<VehicleTypeDetails>): VehicleTypeDetails {
  return { ...COMPLETE_CAR, ...changes };
}
