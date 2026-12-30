import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { CONTENT_LOCALES } from '@/config/content-locales';
import { paths } from '@/config/paths';
import { imageSrcOf } from '@/features/images/api/images';
import { LanguageCodes } from '@/features/info-pages/components/language-marks';
import { VEHICLE_TYPES } from '@/features/routes/api/routes';
import { useLocale } from '@/lib/i18n/use-locale';

import { type AdminVehicleType } from '../api/vehicle-types';
import { VEHICLE_TYPE_NAMES } from '../model/vehicle-type-names';
import { FleetTabs } from './fleet-tabs';
import { useVehicleTypeList } from './use-vehicle-type-list';
import styles from './vehicle-type-list.module.css';

const NS = 'fleet';
const COLUMNS = ['car', 'model', 'passengers', 'bags', 'languages', 'edit'] as const;
/** The list shows the English model, the one every filled-in car has. */
const MODEL_LOCALE = 'en';

// The list of the Fleet page (ADM-FLT01.2–.4): the tabs, then a card with the two vehicle types, each with its photo,
// its model, its capacity and its languages. use-vehicle-type-list.ts holds the logic.
export function VehicleTypeList() {
  const { t } = useTranslation(NS);
  const titleId = useId();
  const { vehicleTypes, ...list } = useVehicleTypeList();

  if (list.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  return (
    <>
      <FleetTabs carCount={vehicleTypes?.length} />
      <section className="card" aria-labelledby={titleId}>
        <div className="card__head">
          <div>
            <h2 id={titleId} className="card__title">
              {t('list.title', { count: vehicleTypes?.length ?? VEHICLE_TYPES.length })}
            </h2>
            <p className="card__desc">{t('list.description')}</p>
          </div>
        </div>

        {list.isLoading ? (
          <div aria-busy="true" aria-label={t('list.loading')}>
            {VEHICLE_TYPES.map((code) => (
              <span key={code} className="skeleton skeleton--row" />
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

        {vehicleTypes ? (
          <table className={styles['table']} aria-labelledby={titleId}>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className={styles[column]}>
                    {t(`list.columns.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vehicleTypes.map((vehicleType) => (
                <VehicleTypeRow key={vehicleType.code} vehicleType={vehicleType} />
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
    </>
  );
}

/** ADM-FLT01.3, .4: a car. What it does not have yet is said, never left blank. */
function VehicleTypeRow({ vehicleType }: { vehicleType: AdminVehicleType }) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const { code, image, passengers, largeSuitcases, smallBags } = vehicleType;
  const model = vehicleType.models[MODEL_LOCALE];
  const bags = largeSuitcases === null || smallBags === null ? null : { largeSuitcases, smallBags };
  // The passengers and the bags in words, "3 khách, 2 vali lớn, 2 túi nhỏ".
  const capacity = new Intl.ListFormat(locale, { type: 'unit' }).format([
    t('list.passengers', { count: passengers }),
    ...(bags === null
      ? [t('list.noBagsShort')]
      : [
          t('list.largeSuitcases', { count: bags.largeSuitcases }),
          t('list.smallBags', { count: bags.smallBags }),
        ]),
  ]);

  return (
    <tr>
      <th scope="row" className={styles['car']}>
        <span className="rows__media">
          {image === null ? (
            <span className="thumb" aria-hidden="true">
              <Icon name="image" className="thumb__icon" />
            </span>
          ) : (
            <img className="thumb" src={imageSrcOf(image.key)} alt="" />
          )}
          <span className="rows__text">
            <span className="rows__title">{VEHICLE_TYPE_NAMES[code][locale]}</span>
            <span className="rows__meta">{code}</span>
          </span>
        </span>
      </th>
      <td className={styles['model']}>
        {model === null ? (
          <span className={styles['none']}>{t('list.noModel')}</span>
        ) : (
          <span lang={MODEL_LOCALE}>{model}</span>
        )}
      </td>
      <td className={styles['passengers']}>{passengers}</td>
      <td className={styles['bags']}>
        <span className={styles['numbers']}>
          {bags === null ? (
            <>
              <span aria-hidden="true">—</span>
              <span className="visually-hidden">{t('list.noBags')}</span>
            </>
          ) : (
            [bags.largeSuitcases, bags.smallBags].join(' / ')
          )}
        </span>
        {/* Below 761px, in place of both columns, whose heads are gone. */}
        <span className={styles['words']}>{capacity}</span>
      </td>
      <td className={styles['languages']}>
        <LanguageCodes
          locales={CONTENT_LOCALES.filter((one) => vehicleType.models[one] !== null)}
          completeOf={(complete) => t('list.complete', { complete })}
          missingOf={(missing) => t('list.missing', { missing })}
        />
      </td>
      <td className={styles['edit']}>
        <Link
          className="btn btn--sm"
          to={paths.fleetCar.getHref(code)}
          aria-label={t(`list.editCar.${code}`)}
        >
          <Icon name="pencil" className="btn__icon" />
          {t('list.edit')}
        </Link>
      </td>
    </tr>
  );
}
