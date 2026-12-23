import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { CONTENT_LOCALE_NAMES } from '@/config/content-locales';
import { paths } from '@/config/paths';
import { VEHICLE_TYPES } from '@/features/routes/api/routes';
import { type AdminTourListItem } from '@/features/tours/api/tours';
import { tourNameOf } from '@/features/tours/model/tour-name';
import { MOVE, type Move } from '@/hooks/use-ordered-list';
import { formatVnd } from '@/lib/i18n/format-money';
import { formatDuration } from '@/lib/i18n/format-route-length';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './tour-list.module.css';

const NS = 'tours';
const COVER_WIDTH = 56;
const COVER_HEIGHT = 42;

interface TourRowProps {
  tour: AdminTourListItem;
  isFirst: boolean;
  isLast: boolean;
  onMove: (id: string, step: Move) => void;
}

// ADM-TRIP01.6–.11: Up and Down, the cover, the name with the departure city and the duration under it, the price of
// each car, Visible or Hidden, and the published languages. Only the name is a link, to the form of the tour (ADM-TRIP02).
export function TourRow({ tour, isFirst, isLast, onMove }: TourRowProps) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const name = tourNameOf(tour.names, locale);
  const label = name?.text ?? t('tour.unnamed');
  const published = tour.publishedLocales.map((code) => CONTENT_LOCALE_NAMES[code]).join(', ');

  return (
    <li className={`rows__item ${tour.isVisible ? '' : 'rows__item--muted'}`.trim()}>
      <div className={styles['moves']}>
        <MoveButton
          label={t('move.up', { name: label })}
          icon="arrowUp"
          disabled={isFirst}
          onMove={() => onMove(tour.id, MOVE.up)}
        />
        <MoveButton
          label={t('move.down', { name: label })}
          icon="arrowDown"
          disabled={isLast}
          onMove={() => onMove(tour.id, MOVE.down)}
        />
      </div>

      <div className={styles['tour']}>
        {tour.coverImage ? (
          <img
            className={styles['cover']}
            src={tour.coverImage.url}
            alt=""
            width={COVER_WIDTH}
            height={COVER_HEIGHT}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className={styles['cover']} aria-hidden="true">
            <Icon name="image" className={styles['coverIcon'] ?? ''} />
          </span>
        )}
        <span className={styles['names']}>
          <Link
            className="rows__title"
            to={paths.dayTrip.getHref(tour.id)}
            lang={name && name.language !== locale ? name.language : undefined}
          >
            {label}
          </Link>
          <span className="rows__meta">
            {t('tour.summary', {
              place: tour.startPlace[locale],
              duration: formatDuration(tour.durationMinutes, locale),
            })}
          </span>
        </span>
      </div>

      <ul className={styles['prices']} aria-label={t('prices.label')}>
        {VEHICLE_TYPES.map((vehicleType) => {
          const price = tour.prices.find((candidate) => candidate.vehicleType === vehicleType);
          return (
            <li key={vehicleType} className={styles['price']}>
              <span className="rows__meta">{t(`prices.${vehicleType}`)}</span>
              {price ? (
                <span className={styles['amount']}>{formatVnd(price.vnd, locale)}</span>
              ) : (
                <span className="rows__meta">{t('prices.none')}</span>
              )}
            </li>
          );
        })}
      </ul>

      <span className={`${styles['visibility'] ?? ''} pill ${tour.isVisible ? 'pill--good' : ''}`}>
        {tour.isVisible ? t('visibility.visible') : t('visibility.hidden')}
      </span>

      {tour.publishedLocales.length > 0 ? (
        <ul
          className={styles['locales']}
          aria-label={t('published.label', { languages: published })}
        >
          {tour.publishedLocales.map((code) => (
            <li key={code} className="pill pill--info">
              {code.toUpperCase()}
            </li>
          ))}
        </ul>
      ) : (
        <span className={`${styles['locales'] ?? ''} rows__meta`}>{t('published.none')}</span>
      )}
    </li>
  );
}

interface MoveButtonProps {
  label: string;
  icon: 'arrowUp' | 'arrowDown';
  disabled: boolean;
  onMove: () => void;
}

// ADM-TRIP01.7: aria-disabled, not disabled, so the focus stays on the button of a tour that just reached the top or
// the bottom.
function MoveButton({ label, icon, disabled, onMove }: MoveButtonProps) {
  return (
    <button
      type="button"
      className={`icon-btn icon-btn--sm ${styles['move'] ?? ''}`}
      aria-label={label}
      aria-disabled={disabled ? true : undefined}
      onClick={disabled ? undefined : onMove}
    >
      <Icon name={icon} className="icon-btn__icon" />
    </button>
  );
}
