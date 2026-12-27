import { type ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { Breadcrumb } from '~/components/breadcrumb';
import { type InfoPageName } from '~/lib/info-pages/info-page-schema';

import styles from './page-intro.module.css';

export interface PageIntroProps {
  readonly page: InfoPageName;
  /** The H1. */
  readonly title: string;
  /** The lead under the H1: paragraphs, or `null` for a text with none. */
  readonly lead: ReactNode;
  /** The language of the H1 and of the lead, when it is not that of the page (AC5). */
  readonly textLang?: string | undefined;
}

/**
 * The top of About us, How booking works and the FAQ (USR-INFO01.1–.3, USR-INFO03.1–.2, USR-INFO04.1 of
 * docs/specs/PCAR-152/design.md): the breadcrumb Home → the page, the one H1, and the lead. No photo lies behind it, so
 * the first paint of the page is text.
 */
export function PageIntro({ page, title, lead, textLang }: PageIntroProps) {
  const t = useTranslations('InfoPages');
  const tSeo = useTranslations('Seo');

  return (
    <>
      <Breadcrumb
        label={t('breadcrumb')}
        parents={[{ name: tSeo('home'), href: '/' }]}
        current={t(`name.${page}`)}
      />
      <h1 className={styles.title} lang={textLang}>
        {title}
      </h1>
      {lead === null ? null : (
        <div className={styles.lead} lang={textLang}>
          {lead}
        </div>
      )}
    </>
  );
}
