import { useFormatter, useTranslations } from 'next-intl';

import { priceWithUsd, useRoutePrice } from '~/features/routes/components/use-route-price';
import { formatDuration } from '~/lib/routes/money';
import { lowestPrice, vehicleChoiceOf } from '~/lib/routes/route-prices';
import { type RouteDetail } from '~/lib/routes/route-schema';

/** A blank line, which separates two paragraphs of the intro (ADM-ROUT02: "Dòng trống tách đoạn"). */
const PARAGRAPH_BREAK = /\n\s*\n/;

/** A paragraph of the intro, with the key of its place: paragraphs have no id, and their order never changes. */
export interface IntroParagraph {
  readonly key: string;
  readonly text: string;
}

/** The text of the summary block of a route page, in the language of the page. */
export interface RouteSummaryText {
  /** The sentence the web builds, "Câu trả lời đầu trang" of the SEO section of the SPEC of PCAR-52. */
  readonly sentence: string;
  /** The paragraphs of the intro of the admin, none when it is empty. */
  readonly paragraphs: readonly IntroParagraph[];
}

/** The paragraphs of an intro: its blocks between blank lines, trimmed, with no empty one. */
export function introParagraphs(intro: string | null): IntroParagraph[] {
  if (intro === null) return [];
  return intro
    .split(PARAGRAPH_BREAK)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
    .map((text, position) => ({ key: `paragraph-${position}`, text }));
}

/**
 * The summary of a route page (USR-ROUT02.8, AC16): the sentence with the origin and the destination in the language of
 * the page, the time and the distance, the "from" price and the cars with a price, written as the "from" price and the
 * time of the top of the page write them (USR-ROUT02.5, .6): `≈ 3 hours`, `1,200,000 VND (~$46)`, or the VND price alone
 * with no exchange rate (AC25). Then the intro of the admin, as paragraphs of plain text.
 */
export function useRouteSummary(route: RouteDetail, vndPerUsd: number | null): RouteSummaryText {
  const t = useTranslations('RoutePage');
  const format = useFormatter();
  const priceOf = useRoutePrice(vndPerUsd);

  return {
    sentence: t('summary', {
      from: route.origin.name,
      to: route.destination.name,
      duration: formatDuration(format, route.durationMinutes),
      distance: format.number(route.distanceKm),
      price: priceWithUsd(priceOf(lowestPrice(route.prices).vnd)),
      vehicles: vehicleChoiceOf(route.prices),
    }),
    paragraphs: introParagraphs(route.intro),
  };
}
