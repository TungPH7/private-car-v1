import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';
import { tourNameOf } from '@/features/tours/model/tour-name';
import { formatClockTime } from '@/lib/i18n/format-time';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './tour-list.module.css';
import { TourRow } from './tour-row';
import { useTourList } from './use-tour-list';

const NS = 'tours';
const SKELETON_ROWS = [1, 2, 3] as const;

// The tour list of the Day trips page (ADM-TRIP01.5–.13): a card with one row per tour, hidden ones included, in the
// order of the web; Up and Down on each row, and "Save order" once the order differs from the saved one. Below 761px
// the save status line (ADM-TRIP01.2) shows under the list; from 761px it is in the top bar. use-tour-list.ts holds
// the logic.
export function TourList() {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const titleId = useId();
  const list = useTourList();

  if (list.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  const isEmpty = !list.isLoading && !list.loadFailed && list.tours.length === 0;

  return (
    <>
      <section className="card" aria-labelledby={titleId}>
        {isEmpty ? (
          // ADM-TRIP01.13 in place of the list.
          <div className={styles['empty']}>
            <Icon name="compass" className={styles['emptyIcon'] ?? ''} />
            <h2 id={titleId} className="card__title">
              {t('empty.title')}
            </h2>
            <p className="card__desc">{t('empty.description')}</p>
            <Link className="btn btn--primary" to={paths.dayTrip.getHref(paths.dayTrip.newId)}>
              <Icon name="plus" className="btn__icon" />
              {t('add')}
            </Link>
            <Link to={paths.places.getHref()}>{t('empty.addPlace')}</Link>
          </div>
        ) : (
          <div className="card__head">
            <div>
              <h2 id={titleId} className="card__title">
                {t('list.title')}
              </h2>
              <p className="card__desc">{t('list.hint')}</p>
            </div>
          </div>
        )}

        {list.isLoading ? (
          <div aria-busy="true" aria-label={t('list.loading')}>
            {SKELETON_ROWS.map((row) => (
              <span key={row} className="skeleton skeleton--row" />
            ))}
          </div>
        ) : null}

        {list.loadFailed ? (
          <div className={styles['error']}>
            <p className="alert" role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t('errors.loadFailed')}
            </p>
            <button type="button" className="btn btn--sm" onClick={list.reload}>
              {t('errors.retry')}
            </button>
          </div>
        ) : null}

        {list.tours.length > 0 ? (
          <ul className={`rows ${styles['rows'] ?? ''}`} aria-labelledby={titleId}>
            {list.tours.map((tour, index) => (
              <TourRow
                key={tour.id}
                tour={tour}
                isFirst={index === 0}
                isLast={index === list.tours.length - 1}
                onMove={list.move}
              />
            ))}
          </ul>
        ) : null}

        {/* Always in the page, so a screen reader reads where a tour went the moment it moves (ADM-TRIP01.7). */}
        <p className="visually-hidden" role="status">
          {list.announcement
            ? t('move.position', {
                name: tourNameOf(list.announcement.item.names, locale)?.text ?? t('tour.unnamed'),
                position: list.announcement.position,
                count: list.announcement.count,
              })
            : null}
        </p>
      </section>

      <div className={styles['actions']}>
        {list.changed ? (
          // aria-disabled, not disabled: the button keeps its focus while it saves.
          <button
            type="button"
            className="btn btn--primary"
            aria-disabled={list.isSaving ? true : undefined}
            onClick={list.submit}
          >
            {list.isSaving ? t('save.saving') : t('save.submit')}
          </button>
        ) : null}

        {list.saveErrorKey ? (
          <div className={styles['error']}>
            <p className="alert" role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t(list.saveErrorKey)}
            </p>
            {list.saveErrorKey === 'errors.stale' ? (
              <button type="button" className="btn btn--sm" onClick={list.reload}>
                {t('errors.reload')}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* The save status line of ADM-TRIP01.2 below 761px; the top bar shows it from 761px. */}
        <p className={styles['status']} role="status">
          {list.savedAt ? (
            <>
              <span className="status-dot" aria-hidden="true" />
              {t('shell.savedAt', { ns: 'common', time: formatClockTime(list.savedAt, locale) })}
            </>
          ) : null}
        </p>
      </div>
    </>
  );
}
