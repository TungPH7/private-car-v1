import { type ReactNode, useId } from 'react';

import styles from './route-section.module.css';

/**
 * The ids of the sections of a route page, the same in every language: the list of sections links to them, and so do
 * links from outside. They do not change once they are on Production (NFR7 of the SPEC of PCAR-140).
 */
export type RouteSectionId = 'prices' | 'included' | 'airport' | 'stops' | 'more';

export interface RouteSectionProps {
  readonly id: RouteSectionId;
  /** The H2, in the language of the page, which names the section. */
  readonly title: string;
  /** A chip or a sentence, 12px under the H2. */
  readonly lead?: ReactNode;
  /** A band of bg-alt from edge to edge behind the section, for the stops (USR-ROUT02.16). */
  readonly band?: boolean;
  readonly children: ReactNode;
}

/**
 * The frame of a section of a route page with an H2 (USR-ROUT02.9, .13, .15, .16 and .18 of PCAR-140): the space above
 * it, its own column of 1200px with the margin of the page inside, the H2 and its lead. A block with no data does not
 * render it, so it leaves no space. A server component.
 */
export function RouteSection({ id, title, lead, band = false, children }: RouteSectionProps) {
  const titleId = useId();

  return (
    <section
      id={id}
      className={band ? `${styles.section} ${styles.band}` : styles.section}
      aria-labelledby={titleId}
    >
      <div className={styles.column}>
        <div className={styles.head}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {lead === undefined ? null : <div className={styles.lead}>{lead}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}
