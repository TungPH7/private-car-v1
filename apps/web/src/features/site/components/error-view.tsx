import { type ReactNode } from 'react';

import styles from './error-view.module.css';

interface ErrorViewProps {
  /** The label above the heading, such as "Error 404" (USR-ERR01.2); the page of a render error has none. */
  label?: string;
  /** The one H1 of the page (USR-ERR01.3). */
  heading: string;
  /** The description under the heading (USR-ERR01.4). */
  description: string;
  /** The one action of the page: the link home of the 404 (USR-ERR01.5), or "Try again" after a render error. */
  action: ReactNode;
}

/**
 * The content block of USR-ERR01 of PCAR-8, shared by the 404 page and the page of a render error: in the 1200px
 * column, aligned left with the text of the hero. Its main asks the header for its solid bar with `data-header`, as no
 * image or gradient sits behind it (USR-ERR01.1, site-header.module.css).
 */
export function ErrorView({ label, heading, description, action }: ErrorViewProps) {
  return (
    <main className={styles.page} data-header="solid">
      <div className={styles.content}>
        {label ? <p className={styles.label}>{label}</p> : null}
        <h1 className={styles.heading}>{heading}</h1>
        <p className={styles.description}>{description}</p>
        {action}
      </div>
    </main>
  );
}
