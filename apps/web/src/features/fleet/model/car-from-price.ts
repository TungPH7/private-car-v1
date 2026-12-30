import { type RoutePrice, type RouteSummary, type VehicleType } from '~/lib/routes/route-schema';

/**
 * The "From" price of a car on the page of the cars (USR-FLT01.7, AC2 of PCAR-154): the lowest price of its vehicle type
 * among the visible routes, in VND, or `null` when no route has one, and the page then shows no price.
 */
export function carFromPrice(
  routes: readonly Pick<RouteSummary, 'prices'>[],
  vehicleType: VehicleType,
): number | null {
  const prices = routes
    .flatMap((route): readonly RoutePrice[] => route.prices)
    .filter((price) => price.vehicleType === vehicleType)
    .map((price) => price.vnd);
  return prices.length === 0 ? null : Math.min(...prices);
}
