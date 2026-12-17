import { type Locale } from '@/lib/i18n/config';

// The USD preview of the Exchange rate page (ADM-SET02.6): the dollar price the web shows for an example price, at the
// rate being typed. Same formula and same example set as src/lib/routes/money.ts of the web (NFR22 of the SPEC of
// PCAR-52, AC24, AC25), so what the owner sees here is what a visitor sees there.

/** The example price of the preview: the 4-seat price of the example of AC24. */
export const PREVIEW_VND = 1_200_000;

/** What goes before the dollar amount in every language (AC24), as on the web: `~` approximate, `$` the dollar. */
export const APPROX_USD_PREFIX = '~$';

/**
 * The dollar price of a VND price: VND divided by the rate, rounded half up, in integers, as
 * `floor((2 × vnd + rate) / (2 × rate))`. `null` when there is no rate (AC25), or when the result is 0, as the web then
 * shows no dollar price.
 */
export function usdFromVnd(vnd: number, vndPerUsd: number | null): number | null {
  if (vndPerUsd === null || vndPerUsd <= 0) return null;
  const usd = Math.floor((2 * vnd + vndPerUsd) / (2 * vndPerUsd));
  return usd > 0 ? usd : null;
}

/** A whole dollar amount as `~$` and the number in the digit groups of the language, as `~$46` or `~$1.234`. */
export function formatApproxUsd(usd: number, locale: Locale): string {
  return `${APPROX_USD_PREFIX}${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(usd)}`;
}
