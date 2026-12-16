import { type RoutePrice } from '~/lib/routes/route-schema';

/**
 * The cars a route has a price for, as the summary sentence of a route page names them (USR-ROUT02.8, the select
 * `{vehicles}` of "Câu trả lời đầu trang" in the SEO section of the SPEC of PCAR-52): both cars, or the one car.
 */
export type VehicleChoice = 'both' | 'four' | 'seven';

/**
 * The "from" price of a route (USR-ROUT02.5, AC16): the lowest of the cars with a price. A route the api returns has
 * at least one price (API Contract "Tuyến công khai"); a car with no price is not in the list at all (AC24).
 */
export function lowestPrice(prices: readonly RoutePrice[]): RoutePrice {
  return prices.reduce((lowest, price) => (price.vnd < lowest.vnd ? price : lowest));
}

/** Which cars a route has a price for: both, or the 4-seat or the 7-seat car only (AC16). */
export function vehicleChoiceOf(prices: readonly RoutePrice[]): VehicleChoice {
  const hasFour = prices.some((price) => price.vehicleType === 'seat-4');
  const hasSeven = prices.some((price) => price.vehicleType === 'seat-7');
  if (hasFour && hasSeven) return 'both';
  return hasFour ? 'four' : 'seven';
}
