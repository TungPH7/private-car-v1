import { useId } from 'react';

import { Trans, useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { CONTENT_LOCALE_NAMES, CONTENT_LOCALES } from '@/config/content-locales';
import { paths } from '@/config/paths';
import { locales } from '@/lib/i18n/config';
import { formatDayTime } from '@/lib/i18n/format-date';
import { useLocale } from '@/lib/i18n/use-locale';

import { INFO_PAGE_CODES, type InfoPageSummary } from '../api/info-pages';
import styles from './info-page-list.module.css';
import { InfoPageTabs } from './info-page-tabs';
import { useInfoPageList } from './use-info-page-list';

const NS = 'info-pages';
const SKELETON_ROWS = [1, 2, 3] as const;
const COLUMNS = ['page', 'path', 'languages', 'updated', 'edit'] as const;

// The list of the Information pages page (ADM-INFO01.2–.5): the tabs, then a card with the five pages, each with its
// path, its languages and its last edit. use-info-page-list.ts holds the logic.
export function InfoPageList() {
  const { t } = useTranslation(NS);
  const titleId = useId();
  const { pages, ...list } = useInfoPageList();

  if (list.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  return (
    <>
      <InfoPageTabs faqCount={list.faqCount} />
      <section className="card" aria-labelledby={titleId}>
        <div className="card__head">
          <h2 id={titleId} className="card__title">
            {t('list.title', { count: pages?.length ?? INFO_PAGE_CODES.length })}
          </h2>
        </div>

        {list.isLoading ? (
          <div aria-busy="true" aria-label={t('list.loading')}>
            {SKELETON_ROWS.map((row) => (
              <span key={row} className="skeleton skeleton--row" />
            ))}
          </div>
        ) : null}

        {list.loadFailed ? (
          <div className={styles['loadError']}>
            <p className="alert" role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t('errors.listFailed')}
            </p>
            <button type="button" className="btn btn--sm" onClick={list.retry}>
              {t('errors.retry')}
            </button>
          </div>
        ) : null}

        {pages ? (
          <table className={styles['table']} aria-labelledby={titleId}>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col">
                    {t(`list.columns.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pages.map((summary) => (
                <PageRow key={summary.page} summary={summary} />
              ))}
            </tbody>
          </table>
        ) : null}

        <p className={styles['note']}>
          <Trans
            t={t}
            i18nKey="list.contact"
            components={{ channels: <Link to={paths.contactChannels.getHref()} /> }}
          />
        </p>
      </section>
    </>
  );
}

/** ADM-INFO01.3, .4: a page, its name also in the other language of the admin, under it. */
function PageRow({ summary }: { summary: InfoPageSummary }) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const { page, contentUpdatedAt } = summary;
  const name = t(`pages.${page}.name`);

  return (
    <tr>
      <th scope="row">
        <span className={styles['name']}>{name}</span>
        <span className={styles['otherName']} lang={locales.find((other) => other !== locale)}>
          {t(`pages.${page}.otherName`)}
        </span>
      </th>
      <td className={styles['path']}>{`/${page}`}</td>
      <td>
        <LanguageMarks locales={summary.locales} />
      </td>
      <td className={styles['updated']}>
        {/* The words of the column, whose head is gone below 761px. */}
        <span className={styles['updatedLabel']} aria-hidden="true">
          {t('list.columns.updated')}
        </span>
        <time dateTime={contentUpdatedAt}>{formatDayTime(contentUpdatedAt, locale)}</time>
      </td>
      <td className={styles['action']}>
        <Link
          className="btn btn--sm"
          to={paths.infoPage.getHref(page)}
          aria-label={t('list.editPage', { name })}
        >
          <Icon name="pencil" className="btn__icon" />
          {t('list.edit')}
        </Link>
      </td>
    </tr>
  );
}

/**
 * The six languages of the web by their codes: filled for one with a text, a dashed ring for one with none, so the
 * colour is not alone. A screen reader hears their names instead, as one image.
 */
function LanguageMarks({ locales: complete }: { locales: InfoPageSummary['locales'] }) {
  const { t } = useTranslation(NS);
  const { locale: adminLocale } = useLocale();
  const namesOf = (hasText: boolean) =>
    CONTENT_LOCALES.filter((locale) => complete.includes(locale) === hasText).map(
      (locale) => CONTENT_LOCALE_NAMES[locale],
    );
  const words = new Intl.ListFormat(adminLocale, { type: 'unit' });
  const missing = namesOf(false);
  const label = [
    t('list.languages', { complete: words.format(namesOf(true)) }),
    ...(missing.length > 0 ? [t('list.missing', { missing: words.format(missing) })] : []),
  ].join('; ');

  return (
    <span className={styles['marks']} role="img" aria-label={label}>
      {CONTENT_LOCALES.map((locale) => (
        <span
          key={locale}
          className={`${styles['mark'] ?? ''} ${
            styles[complete.includes(locale) ? 'markComplete' : 'markMissing'] ?? ''
          }`}
        >
          {locale.toUpperCase()}
        </span>
      ))}
    </span>
  );
}
