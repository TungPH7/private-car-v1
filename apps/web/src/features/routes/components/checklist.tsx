import { useId } from 'react';

import { ChecklistFrame } from '~/features/routes/components/checklist-frame';
import { useChecklist } from '~/features/routes/components/use-checklist';

import styles from './checklist.module.css';

export interface ChecklistProps {
  /** What the price includes, one line per item, in the order of the admin. */
  readonly included: readonly string[];
  /** What it does not include, likewise. */
  readonly excluded: readonly string[];
  /** The class of the section, from the page, which sets the space above it. */
  readonly className?: string | undefined;
}

/**
 * What the price of a tour page (USR-TRIP02.21, .22) and of the hourly car hire (USR-TRIP03.21) includes: a section named
 * by its H2, then the frame with a column per list that has a line. Nothing at all when both lists are empty. A route
 * page has `RouteIncluded`. A server component: all of it is in the HTML of the server.
 */
export function Checklist({ included, excluded, className }: ChecklistProps) {
  const titleId = useId();
  const text = useChecklist(included, excluded);

  if (text.columns.length === 0) return null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {text.title}
      </h2>
      <ChecklistFrame columns={text.columns} />
    </section>
  );
}
