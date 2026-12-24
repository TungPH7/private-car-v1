import { useFormatter, useTranslations } from 'next-intl';

import {
  type RoutePriceText,
  usdInBrackets,
  useRoutePrice,
} from '~/features/routes/components/use-route-price';
import { APPROX_USD_PREFIX, formatUsdPerKm, formatVnd } from '~/lib/routes/money';
import { type VehicleType } from '~/lib/routes/route-schema';
import { type HourlyPackage } from '~/lib/tours/tour-schema';

/** The price of an extra hour or an extra kilometre of a car, on one line. */
interface ExtraPriceText {
  readonly kind: 'hour' | 'km';
  /** "Extra hour" or "Extra km". */
  readonly label: string;
  readonly vnd: string;
  /** `(~$0.31)`, read as "about 0.31 US dollars"; `null` with no exchange rate, or an amount of 0. */
  readonly usd: RoutePriceText['usd'];
}

/** One car of a package that has a price. */
interface PackageCarText {
  readonly vehicleType: VehicleType;
  /** "4 seats". */
  readonly label: string;
  readonly price: RoutePriceText;
  /** "Fits up to 3 passengers". */
  readonly fits: string;
  /** The extra prices the admin has set: none, one or both. */
  readonly extras: readonly ExtraPriceText[];
}

/** The card of one package. */
interface PackageCardText {
  readonly id: string;
  /** "4 hours · up to 50 km". */
  readonly name: string;
  readonly cars: readonly PackageCarText[];
}

/** The text of the packages of the hourly car hire, in the language of the page. */
export interface PackageListText {
  /** The H2, "Packages and prices". */
  readonly title: string;
  /** The cards, in the order of the admin. */
  readonly cards: readonly PackageCardText[];
  /** "Price per car, not per person." */
  readonly note: string;
}

/**
 * The text of the packages (USR-TRIP03.6–.12; AC11): the name of each package from its hours and its limit of
 * kilometres, then each car that has a price, its VND price, about how much in USD, how many passengers it fits, and
 * the price of an extra hour and of an extra kilometre that the admin has set. Every dollar amount is whole, but that of
 * an extra kilometre, which shows its cents under 10 dollars (NFR18): 8,000 VND is about ~$0.31, not ~$0.
 */
export function usePackageList(
  packages: readonly HourlyPackage[],
  vndPerUsd: number | null,
): PackageListText {
  const t = useTranslations('HourlyHire');
  const tBooking = useTranslations('TripBooking');
  const tRoutes = useTranslations('Routes');
  const tRoutePage = useTranslations('RoutePage');
  const format = useFormatter();
  const priceOf = useRoutePrice(vndPerUsd);

  function extraHour(vnd: number): ExtraPriceText {
    const price = priceOf(vnd);
    return {
      kind: 'hour',
      label: t('extraHour'),
      vnd: price.vnd,
      usd: price.usd && { ...price.usd, text: usdInBrackets(price.usd.text) },
    };
  }

  function extraKm(vnd: number): ExtraPriceText {
    const usd = formatUsdPerKm(format, vnd, vndPerUsd);
    return {
      kind: 'km',
      label: t('extraKm'),
      vnd: formatVnd(format, vnd),
      usd:
        usd === null
          ? null
          : {
              text: usdInBrackets(`${APPROX_USD_PREFIX}${usd}`),
              label: tRoutes('usdLabel', { usd }),
            },
    };
  }

  return {
    title: t('packagesTitle'),
    note: tRoutePage('priceNote'),
    cards: packages.map(({ id, hours, kmLimit, prices }) => ({
      id,
      name: tBooking('packageName', { hours, km: kmLimit }),
      cars: prices.map(({ vehicleType, vnd, extraHourVnd, extraKmVnd }) => ({
        vehicleType,
        label: tRoutes(`vehicle.${vehicleType}`),
        price: priceOf(vnd),
        fits: tRoutePage(`fits.${vehicleType}`),
        extras: [
          ...(extraHourVnd === null ? [] : [extraHour(extraHourVnd)]),
          ...(extraKmVnd === null ? [] : [extraKm(extraKmVnd)]),
        ],
      })),
    })),
  };
}
