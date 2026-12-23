import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './place-list.module.css';
import { type PlaceRowModel, usePlaceList } from './use-place-list';

const NS = 'places';
const SKELETON_ROWS = [1, 2, 3] as const;

// The place list of the Places page (ADM-ROUT03.5–.9): a card with one row per place, A to Z, or "No places yet" in its
// place. use-place-list.ts holds the logic.
export function PlaceList() {
  const { t } = useTranslation(NS);
  const titleId = useId();
  const list = usePlaceList();

  if (list.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  return (
    <section className={`card ${styles['card'] ?? ''}`} aria-labelledby={titleId}>
      {list.isEmpty ? (
        // ADM-ROUT03.9 in place of the list.
        <div className={styles['empty']}>
          <Icon name="mapPin" className={styles['emptyIcon'] ?? ''} />
          <h2 id={titleId} className="card__title">
            {t('empty.title')}
          </h2>
          <p className="card__desc">{t('empty.description')}</p>
          <Link
            className={`btn btn--primary ${styles['emptyAction'] ?? ''}`}
            to={paths.place.getHref(paths.place.newId)}
          >
            <Icon name="plus" className="btn__icon" />
            {t('add')}
          </Link>
        </div>
      ) : (
        <div className="card__head">
          <h2 id={titleId} className="card__title">
            {t('list.title')}
          </h2>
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
        <div className={styles['loadError']}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {t('errors.loadFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={list.reload}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}

      {list.rows.length > 0 ? (
        <ul className={`rows ${styles['rows'] ?? ''}`} aria-labelledby={titleId}>
          {list.rows.map((row) => (
            <PlaceRow key={row.place.id} row={row} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

// ADM-ROUT03.6–.8: the image (a pin until the list carries images), the name as a link to the form with the name in the
// other language of the admin under it, the airport badge, and the number of routes and tours using the place.
function PlaceRow({ row }: { row: PlaceRowModel }) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const { place } = row;
  const uses = [
    ...(place.routeCount > 0 ? [t('usage.routes', { count: place.routeCount })] : []),
    ...(place.tourCount > 0 ? [t('usage.tours', { count: place.tourCount })] : []),
  ];

  return (
    <li className="rows__item">
      <div className={styles['place']}>
        <span className={styles['thumbnail']} aria-hidden="true">
          <Icon name="mapPin" className={styles['thumbnailIcon'] ?? ''} />
        </span>
        <span className={styles['names']}>
          <Link className="rows__title" to={paths.place.getHref(place.id)}>
            {row.name}
          </Link>
          <span className="rows__meta" lang={row.otherLocale}>
            {row.otherName}
          </span>
        </span>
      </div>

      {place.isAirport ? (
        <span className={`pill pill--info ${styles['airport'] ?? ''}`}>
          <Icon name="plane" className={styles['airportIcon'] ?? ''} />
          {t('airport')}
        </span>
      ) : null}

      <span className={`rows__meta ${styles['usage'] ?? ''}`}>
        {uses.length > 0
          ? t('usage.used', {
              uses: new Intl.ListFormat(locale, { type: 'unit', style: 'short' }).format(uses),
            })
          : t('usage.none')}
      </span>
    </li>
  );
}
