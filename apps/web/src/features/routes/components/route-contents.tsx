import { useTranslations } from 'next-intl';

import { type RouteSectionId } from '~/features/routes/components/route-section';

import styles from './route-contents.module.css';

export interface RouteContentsProps {
  /** The sections the page has, in its order: `routeContents()`. */
  readonly sections: readonly RouteSectionId[];
}

/**
 * The list of sections beside the introduction of a route page, "On this page" (USR-ROUT02.22 of PCAR-140; AC9, AC10):
 * a named navigation with a link to the id of each section. Its title is not a heading. Plain links, not the `Link` of
 * next-intl, a client component (NFR4), so it works with no JavaScript. From 900px only: below, it is not displayed, so
 * screen readers skip it too. A server component.
 */
export function RouteContents({ sections }: RouteContentsProps) {
  const t = useTranslations('RouteContents');
  const title = t('title');

  return (
    <nav className={styles.contents} aria-label={title}>
      <p className={styles.title}>{title}</p>
      <ol className={styles.list}>
        {sections.map((id) => (
          <li key={id}>
            <a href={`#${id}`} className={styles.link}>
              {t(id)}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
