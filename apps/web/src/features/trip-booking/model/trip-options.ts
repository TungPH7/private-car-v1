import { type TripOption } from '~/features/trip-booking/model/build-trip-message';
import { type RoutePrice, type VehicleType, vehicleTypes } from '~/lib/routes/route-schema';
import { type TourDetail } from '~/lib/tours/tour-schema';

// On the server only: the schema files run Zod, which the client never loads.

/** What the form of the page of a tour books: the tour, with its English name for the summary line (AC6), and only the cars it has a price for (AC7). */
export function tourOption(tour: Pick<TourDetail, 'name' | 'nameEn' | 'prices'>): TripOption {
  return {
    subject: { kind: 'tour', name: tour.name, nameEn: tour.nameEn },
    vehicleTypes: vehicleTypesOf(tour.prices),
  };
}

/** The cars that have a price, each once, in the order of the vehicle types. */
function vehicleTypesOf(prices: readonly RoutePrice[]): VehicleType[] {
  return vehicleTypes.filter((type) => prices.some((price) => price.vehicleType === type));
}
