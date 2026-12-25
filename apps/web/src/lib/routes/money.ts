import type { createFormatter } from 'next-intl';

/**
 * Prices and durations of the routes (NFR22 of the SPEC of PCAR-52, AC24, AC25). Every function takes the formatter of
 * next-intl of the page's language, from `getFormatter()` on the server or `useFormatter()` in a component, so numbers
 * follow the conventions of that language. The admin preview of the exchange rate uses the same formula and the same
 * example set in its tests.
 */

/** The part of the formatter of next-intl these functions use. */
export type RouteFormatter = Pick<ReturnType<typeof createFormatter>, 'number' | 'list'>;

/**
 * What goes before the dollar amount in every language (AC24): `~` marks the price as approximate, and `$` is the
 * dollar. `Intl` writes USD differently by language, such as `46 US$` in Vietnamese, so the web writes it itself.
 */
export const APPROX_USD_PREFIX = '~$';

/** The currency of every price as the web writes it (AC1 of the SPEC of PCAR-140): a constant, never translated. */
const VND_UNIT = 'VND';

/** Keeps the number and "VND" together, wherever the line breaks. */
export const NO_BREAK_SPACE = '\u00a0';

/** What goes before a duration in every language: the time of a route is approximate. */
export const APPROX_DURATION_PREFIX = '≈ ';

const MINUTES_PER_HOUR = 60;

const CENTS_PER_USD = 100;

/** Under 10 dollars, the price of an extra kilometre shows its cents. */
const WHOLE_USD_FROM_CENTS = 10 * CENTS_PER_USD;

/** A VND price in two parts, for a card that gives "VND" a style of its own (`VndText`). */
export interface VndParts {
  /** The number in the digit groups of the language, such as `1,300,000`. */
  readonly amount: string;
  readonly unit: typeof VND_UNIT;
}

/** A price in VND, and in USD when there is an exchange rate and the dollar amount is not 0. */
export interface FormattedPrice {
  readonly vnd: string;
  readonly usd: string | null;
}

/**
 * The dollar price of a VND price: VND divided by the rate, rounded half up, in integers, as
 * `floor((2 × vnd + rate) / (2 × rate))`. `null` when there is no rate (AC25), or when the result is 0, so the web
 * shows no dollar price for it.
 */
export function usdFromVnd(vnd: number, vndPerUsd: number | null): number | null {
  if (vndPerUsd === null || vndPerUsd <= 0) return null;
  const usd = Math.floor((2 * vnd + vndPerUsd) / (2 * vndPerUsd));
  return usd > 0 ? usd : null;
}

/**
 * The dollar amount of the price of an extra kilometre of the hourly car hire, in the digits of the language and with no
 * `~$` (NFR18 of the SPEC of Epic PCAR-104): the cents are `floor((200 × vnd + rate) / (2 × rate))`, rounded half up in
 * integers. Under 10 dollars it has two decimals, as `0.31` in English and `0,31` in Vietnamese, since a whole dollar
 * would make it 0; from 10 dollars it is the whole dollar of `usdFromVnd`, as every other price. `null` when there is no
 * rate, or when the result is 0 cents.
 */
export function formatUsdPerKm(
  format: RouteFormatter,
  vnd: number,
  vndPerUsd: number | null,
): string | null {
  if (vndPerUsd === null || vndPerUsd <= 0) return null;
  const cents = Math.floor((200 * vnd + vndPerUsd) / (2 * vndPerUsd));
  const [usd, decimals] =
    cents < WHOLE_USD_FROM_CENTS ? [cents / CENTS_PER_USD, 2] : [usdFromVnd(vnd, vndPerUsd), 0];
  return usd
    ? format.number(usd, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : null;
}

/**
 * A VND price as its number, in the digits of the language, and its unit. Only `formatVnd` and the component `VndText`
 * join them (NFR9 of the SPEC of PCAR-140). The unit is "VND", as the font of the web has no ₫ sign.
 */
export function vndParts(format: RouteFormatter, vnd: number): VndParts {
  return { amount: format.number(vnd, { maximumFractionDigits: 0 }), unit: VND_UNIT };
}

/**
 * A VND price on one line: the number, a no-break space and "VND", in this order in every language, as `1,200,000 VND`
 * in English and `1.200.000 VND` in Vietnamese.
 */
export function formatVnd(format: RouteFormatter, vnd: number): string {
  const { amount, unit } = vndParts(format, vnd);
  return `${amount}${NO_BREAK_SPACE}${unit}`;
}

/** A whole dollar amount as `~$` and the number in the digit groups of the language, as `~$46` or `~$1,234`. */
export function formatApproxUsd(format: RouteFormatter, usd: number): string {
  return `${APPROX_USD_PREFIX}${format.number(usd, { maximumFractionDigits: 0 })}`;
}

/** A VND price, with its dollar price when there is one. */
export function formatPrice(
  format: RouteFormatter,
  vnd: number,
  vndPerUsd: number | null,
): FormattedPrice {
  const usd = usdFromVnd(vnd, vndPerUsd);
  return {
    vnd: formatVnd(format, vnd),
    usd: usd === null ? null : formatApproxUsd(format, usd),
  };
}

/**
 * A duration in hours and minutes of the language, with no prefix, as `3 giờ` or `2 giờ 30 phút`: each unit in its long
 * form, joined as a list of units, both from the CLDR data of `Intl`. A part that is 0 is left out. The card of a day
 * trip (Epic PCAR-104) writes the `≈` in its own message.
 */
export function formatHoursAndMinutes(format: RouteFormatter, totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  const parts: string[] = [];
  if (hours > 0)
    parts.push(format.number(hours, { style: 'unit', unit: 'hour', unitDisplay: 'long' }));
  if (minutes > 0 || hours === 0) {
    parts.push(format.number(minutes, { style: 'unit', unit: 'minute', unitDisplay: 'long' }));
  }
  return format.list(parts, { type: 'unit', style: 'narrow' });
}

/** The duration of a route in hours and minutes of the language, approximate, as `≈ 3 giờ` or `≈ 2 giờ 30 phút`. */
export function formatDuration(format: RouteFormatter, totalMinutes: number): string {
  return `${APPROX_DURATION_PREFIX}${formatHoursAndMinutes(format, totalMinutes)}`;
}

/** The distance of a route in kilometres of the language, as `120 km` in English or `1.250 km` in Vietnamese. */
export function formatDistance(format: RouteFormatter, km: number): string {
  return format.number(km, { style: 'unit', unit: 'kilometer', unitDisplay: 'short' });
}
