import { type Locale, localeSettings } from '~/config/i18n';
import { usdInBrackets } from '~/features/routes/components/use-route-price';
import { formatDuration, formatPrice, type RouteFormatter } from '~/lib/routes/money';
import { lowestPrice, type VehicleChoice, vehicleChoiceOf } from '~/lib/routes/route-prices';
import { type ItineraryItem, type TourDetail } from '~/lib/tours/tour-schema';

/** The most places of the itinerary the sentence names. */
const MAX_SITES = 4;

/**
 * The tag whose rules join the places of the English sentence: "A, B and C", with no comma before "and", as the SPEC
 * writes it and as every other English text of the web does. The rules of plain `en` are the American ones.
 */
const ENGLISH_LIST_TAG = 'en-GB';

/** The arguments of the message `DayTrip.summary`. */
export type TourSummaryValues = {
  /** The start city, in the language of the page. */
  readonly city: string;
  /** As `≈ 8 hours`. */
  readonly duration: string;
  /** The names of the places, joined as the language joins a list; empty with none. */
  readonly sites: string;
  /** How many places `sites` names: with 0, the sentence leaves out ", including …". */
  readonly siteCount: number;
  /** The lowest price of the cars with a price, as `700,000 VND (~$27)`, or in VND only with no exchange rate. */
  readonly price: string;
  readonly vehicles: VehicleChoice;
};

/** The names of the first places of an itinerary, in its order; a row of free text is not a place. */
function siteNames(itinerary: readonly ItineraryItem[]): string[] {
  return itinerary
    .flatMap((item) => (item.kind === 'PLACE' ? [item.place.name] : []))
    .slice(0, MAX_SITES);
}

/** Names joined as the language of the page joins a list, such as "A, B and C" or "A, B và C". */
function joinNames(locale: Locale, names: readonly string[]): string {
  const tag = locale === 'en' ? ENGLISH_LIST_TAG : localeSettings[locale].languageTag;
  return new Intl.ListFormat(tag, { type: 'conjunction', style: 'long' }).format(names);
}

/**
 * What the summary sentence of a tour page says (USR-TRIP02.8; "Câu tóm tắt đầu trang" of the SEO section of the SPEC of
 * Epic PCAR-104), from the tour and the exchange rate of the api: the duration and the "from" price as the top of the
 * page writes them, the names of at most four places of the itinerary, and the cars with a price.
 */
export function tourSummaryValues(
  locale: Locale,
  format: RouteFormatter,
  tour: Pick<TourDetail, 'startPlace' | 'durationMinutes' | 'prices' | 'itinerary'>,
  vndPerUsd: number | null,
): TourSummaryValues {
  const names = siteNames(tour.itinerary);
  const { vnd, usd } = formatPrice(format, lowestPrice(tour.prices).vnd, vndPerUsd);

  return {
    city: tour.startPlace.name,
    duration: formatDuration(format, tour.durationMinutes),
    sites: joinNames(locale, names),
    siteCount: names.length,
    price: usd === null ? vnd : `${vnd} ${usdInBrackets(usd)}`,
    vehicles: vehicleChoiceOf(tour.prices),
  };
}
