import { useId } from 'react';

import { CheckIcon, XIcon } from '~/components/icon';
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
 * What the price of a route page includes (USR-ROUT02.13, .14; AC18, AC31): a section named by its H2, then one card
 * (`ld-checklist` of routes.css) with a column per list that has a line, its H3 and a `ul` of its lines, a ✓ before
 * each line included and a ✗ before each line not included. The marks are icons hidden from screen readers, and each
 * column has its own title, so colour is never the only sign. Nothing at all when both lists are empty. The lines are
 * text, never parsed as HTML (NFR11). A server component: all of it is in the HTML of the server.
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
      <div className="ld-checklist">
        {text.columns.map((column) => (
          <div key={column.kind} className="ld-checklist__col">
            {/* USR-ROUT02.13 "Included", USR-ROUT02.14 "Not included" */}
            <h3 className="ld-checklist__title">{column.title}</h3>
            <ul
              className={
                column.kind === 'excluded'
                  ? 'ld-checklist__list ld-checklist__list--excluded'
                  : 'ld-checklist__list'
              }
            >
              {column.lines.map((line, index) => (
                // The admin may repeat a line, so its place in the list is the key; the list never reorders.
                <li key={index} className="ld-checklist__item">
                  {column.kind === 'excluded' ? <XIcon /> : <CheckIcon />}
                  {line}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
