import { useFormatter, useTranslations } from 'next-intl';

import {
  formatApproxUsd,
  formatVnd,
  usdFromVnd,
  type VndParts,
  vndParts,
} from '~/lib/routes/money';

/** A price as the web shows it: VND, and about how much in USD with what a screen reader says for it. */
export interface RoutePriceText {
  /** On one line, such as `1,200,000 VND` in English and `1.200.000 VND` in Vietnamese. */
  readonly vnd: string;
  /** The number and "VND" apart, for a card with "VND" on a line of its own (`VndLines`). */
  readonly vndParts: VndParts;
  /** `~$46`, read as "about 46 US dollars"; `null` with no exchange rate, or a dollar amount of 0 (AC25). */
  readonly usd: { readonly text: string; readonly label: string } | null;
}

/**
 * A price on one line, as the "from" price and the summary sentence of a route page write it (USR-ROUT02.5, .8): the VND
 * price, then the USD price in brackets, such as `1,200,000 VND (~$46)`; the VND price alone with no USD price (AC25). The
 * brackets are the same in every language, as `~$` is (AC24).
 */
export function priceWithUsd(price: RoutePriceText): string {
  return price.usd === null ? price.vnd : `${price.vnd} ${usdInBrackets(price.usd.text)}`;
}

/** A USD price in brackets, such as `(~$46)`. */
export function usdInBrackets(usd: string): string {
  return `(${usd})`;
}

/**
 * The function that writes a VND price of a route in the language of the page (AC24, AC25, NFR22 of the SPEC of
 * PCAR-52), for the cards of the route list (USR-ROUT01.11) and the "from" price, the summary sentence and the price
 * cards of a route page (USR-ROUT02.5, .8, .10, .11). The USD price is there only when the admin has set a rate.
 */
export function useRoutePrice(vndPerUsd: number | null): (vnd: number) => RoutePriceText {
  const t = useTranslations('Routes');
  const format = useFormatter();

  return (vnd) => {
    const usd = usdFromVnd(vnd, vndPerUsd);
    return {
      vnd: formatVnd(format, vnd),
      vndParts: vndParts(format, vnd),
      usd:
        usd === null ? null : { text: formatApproxUsd(format, usd), label: t('usdLabel', { usd }) },
    };
  };
}
