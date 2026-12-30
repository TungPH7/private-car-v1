import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import {
  CONTENT_LOCALE_NAMES,
  CONTENT_LOCALES,
  type ContentLocale,
} from '@/config/content-locales';
import { paths } from '@/config/paths';
import { LanguageCodes } from '@/features/info-pages/components/language-marks';
import { useLocale } from '@/lib/i18n/use-locale';

import { type AdminDriver } from '../api/drivers';
import { hasFullIntroduction } from '../model/driver-rules';
import styles from './driver-list.module.css';
import { DriverPhoto } from './driver-photo';
import { FleetTabs } from './fleet-tabs';
import { useDriverList } from './use-driver-load';

const NS = 'fleet';
const COLUMNS = ['driver', 'speaks', 'drivingSince', 'introductions', 'edit'] as const;
const SKELETON_ROWS = [1, 2, 3] as const;
/** What an empty cell shows; a screen reader hears its words instead. */
const NOTHING = '—';

// The list of the drivers (ADM-FLT03.2, .3, .6; AC14 of PCAR-154): the tabs, then a card with every driver in the order
// of the web, the hidden ones too, each with what is still missing before the web can show it. use-driver-load.ts holds
// the logic. No driver is deleted (AC22): one who leaves is hidden.
export function DriverList() {
  const { t } = useTranslation(NS);
  const titleId = useId();
  const { drivers, ...list } = useDriverList();

  if (list.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  return (
    <>
      <FleetTabs />
      <section className="card" aria-labelledby={titleId}>
        <div className="card__head">
          <div>
            <h2 id={titleId} className="card__title">
              {drivers === undefined
                ? t('tabs.drivers')
                : t('driverList.title', { count: drivers.length })}
            </h2>
            <p className="card__desc">{t('driverList.description')}</p>
          </div>
        </div>

        {list.isLoading ? (
          <div aria-busy="true" aria-label={t('driverList.loading')}>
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
            <button type="button" className="btn btn--sm" onClick={list.retry}>
              {t('errors.retry')}
            </button>
          </div>
        ) : null}

        {drivers?.length === 0 ? (
          <div className={styles['empty']}>
            <p>{t('driverList.empty')}</p>
            <Link className="btn" to={paths.fleetDriver.getHref(paths.fleetDriver.newId)}>
              <Icon name="plus" className="btn__icon" />
              {t('driverList.add')}
            </Link>
          </div>
        ) : null}

        {drivers !== undefined && drivers.length > 0 ? (
          <table className={styles['table']} aria-labelledby={titleId}>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className={styles[column]}>
                    {t(`driverList.columns.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {drivers.map((driver) => (
                <DriverRow key={driver.id} driver={driver} />
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
    </>
  );
}

function DriverRow({ driver }: { driver: AdminDriver }) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const { firstName, photo, drivingSince, languages, missingToShow } = driver;
  const missing = new Intl.ListFormat(locale, { type: 'unit' }).format(
    missingToShow.map((part) => t(`driverList.missingParts.${part}`)),
  );
  const noPhoto = (
    <span className="thumb thumb--round" aria-hidden="true">
      <Icon name="user" className="thumb__icon" />
    </span>
  );

  return (
    <tr>
      <th scope="row" className={styles['driver']}>
        <span className="rows__media">
          {photo === null ? (
            noPhoto
          ) : (
            <DriverPhoto
              imageKey={photo.key}
              className="thumb thumb--round"
              alt=""
              placeholder={noPhoto}
            />
          )}
          <span className="rows__text">
            <span className="rows__title">{firstName}</span>
          </span>
        </span>
      </th>
      {missingToShow.length > 0 ? (
        <td className={styles['missing']}>
          <span className={styles['warning']}>
            <Icon name="alertCircle" className={styles['warningIcon'] ?? ''} />
            {t('driverList.missingToShow', { parts: missing })}
          </span>
        </td>
      ) : null}
      <td className={styles['speaks']}>
        {languages.length === 0 ? (
          <Nothing
            words={t('driverList.noLanguages')}
            inline={t('driverList.speaks', { languages: NOTHING })}
          />
        ) : (
          <SpokenLanguages locales={languages} />
        )}
      </td>
      <td className={styles['drivingSince']}>
        {drivingSince === null ? (
          <Nothing
            words={t('driverList.noDrivingSince')}
            inline={t('driverList.drivingSince', { year: NOTHING })}
          />
        ) : (
          <>
            <span className={styles['cell']}>{drivingSince}</span>
            {/* Below 761px, where the columns have no head. */}
            <span className={styles['inline']}>
              {t('driverList.drivingSince', { year: drivingSince })}
            </span>
          </>
        )}
      </td>
      <td className={styles['introductions']}>
        <LanguageCodes
          locales={CONTENT_LOCALES.filter((one) => hasFullIntroduction(driver.translations[one]))}
          completeOf={(complete) => t('driverList.complete', { complete })}
          missingOf={(missingLanguages) => t('driverList.missing', { missing: missingLanguages })}
        />
      </td>
      <td className={styles['edit']}>
        <Link
          className="btn btn--sm"
          to={paths.fleetDriver.getHref(driver.id)}
          aria-label={t('driverList.editDriver', { name: firstName })}
        >
          <Icon name="pencil" className="btn__icon" />
          {t('driverList.edit')}
        </Link>
      </td>
    </tr>
  );
}

/** An empty cell: a dash under the head of its column, or `inline` below 761px, and `words` for a screen reader. */
function Nothing({ words, inline }: { words: string; inline: string }) {
  return (
    <>
      <span className={styles['cell']} aria-hidden="true">
        {NOTHING}
      </span>
      <span className={styles['inline']} aria-hidden="true">
        {inline}
      </span>
      <span className="visually-hidden">{words}</span>
    </>
  );
}

/** The codes of the languages a driver speaks; a screen reader hears their names, as one image. */
function SpokenLanguages({ locales }: { locales: readonly ContentLocale[] }) {
  const { t } = useTranslation(NS);
  const { locale: adminLocale } = useLocale();
  const names = new Intl.ListFormat(adminLocale, { type: 'unit' }).format(
    locales.map((locale) => CONTENT_LOCALE_NAMES[locale]),
  );
  return (
    <span
      className="lang-codes"
      role="img"
      aria-label={t('driverList.speaks', { languages: names })}
    >
      {locales.map((locale) => (
        <span key={locale} className="lang-code">
          {locale.toUpperCase()}
        </span>
      ))}
    </span>
  );
}
