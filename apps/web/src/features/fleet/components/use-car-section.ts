import { useLocale, useTranslations } from 'next-intl';

import { defaultLocale, isLocale } from '~/config/i18n';
import { textLangOf } from '~/features/info-pages/model/text-lang';
import { type RoutePriceText, useRoutePrice } from '~/features/routes/components/use-route-price';
import { type Amenity, type VehicleTypeDetails } from '~/lib/fleet/vehicle-type-schema';

/** The numbers of a car, in the order of the design. */
export type CarSpecName = 'passengers' | 'largeSuitcases' | 'smallBags';

export interface CarSpec {
  readonly name: CarSpecName;
  readonly count: number;
  /** "passengers", "large suitcase": the singular or the plural of the language of the page. */
  readonly label: string;
}

/** The text of the block of a car, in the language of the page. */
export interface CarSectionText {
  readonly name: string;
  /** "4 seats". */
  readonly seats: string;
  /** The model, with its `lang` while the admin has it in English only; `null` until the admin writes it. */
  readonly model: { readonly text: string; readonly lang: string | undefined } | null;
  readonly imageAlt: string;
  /** The passengers, then the suitcases and the bags once the admin has given them. */
  readonly specs: readonly CarSpec[];
  readonly amenitiesLabel: string;
  readonly amenities: readonly { readonly code: Amenity; readonly label: string }[];
  /** The "From" price; `null` when no visible route has a price for the car. */
  readonly from: {
    readonly label: string;
    readonly price: RoutePriceText;
    readonly link: string;
  } | null;
}

/**
 * The text of the block of a vehicle type (USR-FLT01.3–.7; AC1–AC3 of PCAR-154): its name and seats are fixed strings of
 * the web (Q4 of the SPEC), as on a route page, and the rest is what the admin has filled in. The price is written as
 * every "from" price of the web is, its USD line only with an exchange rate.
 */
export function useCarSection(
  car: VehicleTypeDetails,
  fromPrice: number | null,
  vndPerUsd: number | null,
): CarSectionText {
  const t = useTranslations('Cars');
  const tRoute = useTranslations('RoutePage');
  const tRoutes = useTranslations('Routes');
  const activeLocale = useLocale();
  const priceOf = useRoutePrice(vndPerUsd);

  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const { code, model } = car;
  const name = tRoute(`offer.${code}.name`);
  const counts: readonly (readonly [CarSpecName, number | null])[] = [
    ['passengers', car.passengers],
    ['largeSuitcases', car.largeSuitcases],
    ['smallBags', car.smallBags],
  ];

  return {
    name,
    seats: tRoutes(`vehicle.${code}`),
    model: model === null ? null : { text: model.text, lang: textLangOf(model.locale, locale) },
    imageAlt: model === null ? name : t('imageAlt', { car: name, model: model.text }),
    specs: counts.flatMap(([spec, count]) =>
      count === null ? [] : [{ name: spec, count, label: t(`specs.${spec}`, { count }) }],
    ),
    amenitiesLabel: t('amenitiesLabel'),
    amenities: car.amenities.map((amenity) => ({
      code: amenity,
      label: t(`amenities.${amenity}`),
    })),
    from:
      fromPrice === null
        ? null
        : { label: t('from'), price: priceOf(fromPrice), link: t('routes') },
  };
}
