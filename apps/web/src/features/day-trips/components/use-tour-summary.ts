import { useFormatter, useLocale, useTranslations } from 'next-intl';

import { defaultLocale, isLocale } from '~/config/i18n';
import { tourSummaryValues } from '~/features/day-trips/model/tour-summary';
import {
  type IntroParagraph,
  introParagraphs,
} from '~/features/routes/components/use-route-summary';
import { type TourDetail } from '~/lib/tours/tour-schema';

/** The text of the summary block of a tour page, in the language of the page. */
export interface TourSummaryText {
  /** The sentence the web builds, "Câu tóm tắt đầu trang" of the SEO section of the SPEC of Epic PCAR-104. */
  readonly sentence: string;
  /** The paragraphs of the intro of the admin, none when it is empty. */
  readonly paragraphs: readonly IntroParagraph[];
}

/** The text of the summary block (USR-TRIP02.8): the sentence of the web, then the intro of the admin as plain text. */
export function useTourSummary(tour: TourDetail, vndPerUsd: number | null): TourSummaryText {
  const t = useTranslations('DayTrip');
  const pageLocale = useLocale();
  const locale = isLocale(pageLocale) ? pageLocale : defaultLocale;
  const format = useFormatter();

  return {
    sentence: t('summary', tourSummaryValues(locale, format, tour, vndPerUsd)),
    paragraphs: introParagraphs(tour.intro),
  };
}
