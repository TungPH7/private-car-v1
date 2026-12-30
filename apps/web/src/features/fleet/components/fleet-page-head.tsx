import { useTranslations } from 'next-intl';

import { Breadcrumb } from '~/components/breadcrumb';

import styles from './fleet-page-head.module.css';

export interface FleetPageHeadProps {
  /** The name of the page in the breadcrumb. */
  readonly current: string;
  /** The one H1 of the page. */
  readonly title: string;
  readonly lead: string;
}

/** The breadcrumb, the H1 and the lead of the page of the cars and of the drivers (USR-FLT01.1, USR-FLT02.1). */
export function FleetPageHead({ current, title, lead }: FleetPageHeadProps) {
  const tPages = useTranslations('InfoPages');
  const tSeo = useTranslations('Seo');

  return (
    <>
      <Breadcrumb
        label={tPages('breadcrumb')}
        parents={[{ name: tSeo('home'), href: '/' }]}
        current={current}
      />
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.lead}>{lead}</p>
    </>
  );
}
