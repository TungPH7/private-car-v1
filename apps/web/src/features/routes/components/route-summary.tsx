import { useRouteSummary } from '~/features/routes/components/use-route-summary';
import { type RouteDetail } from '~/lib/routes/route-schema';

import styles from './route-summary.module.css';

export interface RouteSummaryProps {
  readonly route: RouteDetail;
  /** The exchange rate of the admin, or `null` when it has none: the sentence has the VND price only (AC25). */
  readonly vndPerUsd: number | null;
}

/**
 * The summary and the intro of a route page (USR-ROUT02.8; AC16, AC31), right under the name of the route: first the
 * sentence the web builds from the route, a plain `p` in the style of a lead, which Google and the AI answer engines
 * can quote; then the intro of the admin, one `p` per paragraph. Always there, with the sentence alone when the intro is
 * empty. Both are text in the HTML of the server: the intro is never parsed as HTML (NFR11). A server component.
 */
export function RouteSummary({ route, vndPerUsd }: RouteSummaryProps) {
  const text = useRouteSummary(route, vndPerUsd);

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
