import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { CONTENT_LOCALE_NAMES } from '@/config/content-locales';
import { paths } from '@/config/paths';
import { type AdminRouteListItem, VEHICLE_TYPE } from '@/features/routes/api/routes';
import { MOVE, type Move } from '@/hooks/use-ordered-list';
import { formatVnd } from '@/lib/i18n/format-money';
import { formatDistance, formatDuration } from '@/lib/i18n/format-route-length';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './route-list.module.css';

const NS = 'routes';
const VEHICLE_TYPES = [VEHICLE_TYPE.seat4, VEHICLE_TYPE.seat7] as const;
const COVER_WIDTH = 56;
const COVER_HEIGHT = 42;

export interface RouteRowProps {
  route: AdminRouteListItem;
  name: string;
  isFirst: boolean;
  isLast: boolean;
  onMove: (id: string, step: Move) => void;
}

// ADM-ROUT01.6–.11: Up and Down, the cover, the name and its distance and duration, the price of each car, Visible or Hidden, and the published
// languages. The row is not a link, so the buttons are not inside one.
export function RouteRow({ route, name, isFirst, isLast, onMove }: RouteRowProps) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const published = route.publishedLocales.map((code) => CONTENT_LOCALE_NAMES[code]).join(', ');

  return (
    <li className={`rows__item ${route.isVisible ? '' : 'rows__item--muted'}`.trim()}>
      <div className={styles['moves']}>
        <MoveButton
          label={t('move.up', { name })}
          icon="arrowUp"
          disabled={isFirst}
          onMove={() => onMove(route.id, MOVE.up)}
        />
        <MoveButton
          label={t('move.down', { name })}
          icon="arrowDown"
          disabled={isLast}
          onMove={() => onMove(route.id, MOVE.down)}
        />
      </div>

      <div className={styles['route']}>
        {route.coverImage ? (
          <img
            className={styles['cover']}
            src={route.coverImage.url}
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
          {/* ADM-ROUT01.8: only the name is a link, so Up and Down are not inside one. */}
          <Link className="rows__title" to={paths.route.getHref(route.id)}>
            {name}
          </Link>
          <span className="rows__meta">
            {t('route.length', {
              distance: formatDistance(route.distanceKm, locale),
              duration: formatDuration(route.durationMinutes, locale),
            })}
          </span>
        </span>
      </div>

      <ul className={styles['prices']} aria-label={t('prices.label')}>
        {VEHICLE_TYPES.map((vehicleType) => {
          const price = route.prices.find((candidate) => candidate.vehicleType === vehicleType);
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

      <span className={`${styles['visibility'] ?? ''} pill ${route.isVisible ? 'pill--good' : ''}`}>
        {route.isVisible ? t('visibility.visible') : t('visibility.hidden')}
      </span>

      {route.publishedLocales.length > 0 ? (
        <ul
          className={styles['locales']}
          aria-label={t('published.label', { languages: published })}
        >
          {route.publishedLocales.map((code) => (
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

// ADM-ROUT01.7: aria-disabled, not disabled, so the focus stays on the button of a route that just reached the top or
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
