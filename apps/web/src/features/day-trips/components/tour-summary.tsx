import { useTourSummary } from '~/features/day-trips/components/use-tour-summary';
// The block of a route page with another sentence (USR-TRIP02.8: "như USR-ROUT02.8"): it takes its styles from there.
import styles from '~/features/routes/components/route-summary.module.css';
import { type TourDetail } from '~/lib/tours/tour-schema';

export interface TourSummaryProps {
  readonly tour: TourDetail;
  /** The exchange rate of the admin, or `null` when it has none: the sentence has the VND price only. */
  readonly vndPerUsd: number | null;
}

/**
 * The summary and the intro of a tour page (USR-TRIP02.8; AC5), right under the name of the tour: first the sentence
 * the web builds from the tour, a plain `p` in the style of a lead, which Google and the AI answer engines can quote;
 * then the intro of the admin, one `p` per paragraph. Always there, with the sentence alone when the intro is empty.
 * Both are text in the HTML of the server: the intro is never parsed as HTML (NFR10). A server component.
 */
export function TourSummary({ tour, vndPerUsd }: TourSummaryProps) {
  const text = useTourSummary(tour, vndPerUsd);

  return (
    <div className={styles.summary}>
      <p className={styles.sentence}>{text.sentence}</p>
      {text.paragraphs.map((paragraph) => (
        <p key={paragraph.key} className={styles.paragraph}>
          {paragraph.text}
        </p>
      ))}
    </div>
  );
}
