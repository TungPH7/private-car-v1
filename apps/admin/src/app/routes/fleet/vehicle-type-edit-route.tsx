import { Trans, useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { NotFoundRoute } from '@/app/routes/not-found/not-found-route';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { useWebUrl } from '@/config/use-runtime-config';
import { isVehicleType } from '@/features/fleet/api/vehicle-types';
import { VehicleTypeEditor } from '@/features/fleet/components/vehicle-type-editor';
import { VEHICLE_TYPE_NAMES } from '@/features/fleet/model/vehicle-type-names';
import { type VehicleType } from '@/features/routes/api/routes';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './vehicle-type-edit-route.module.css';

/** The page of the cars on the web, in the language every vehicle type has a model in; a block has the code as its id. */
const WEB_PATH = '/en/cars';

// The page of a vehicle type (ADM-FLT02) at /fleet/cars/:vehicleType: the way back to the list, the title and "Xem trên
// web" (.1), then the form (.2–.6). A code of no vehicle type has no page. Behind RequireModule('fleet') in
// src/app/routes.tsx.
export function VehicleTypeEditRoute() {
  const { vehicleType } = useParams();
  if (!isVehicleType(vehicleType)) return <NotFoundRoute />;
  // A key of its own, so the form of one car never takes what was typed in another.
  return <EditPage key={vehicleType} code={vehicleType} />;
}

function EditPage({ code }: { code: VehicleType }) {
  const { t } = useTranslation('fleet');
  const { locale } = useLocale();
  const webUrl = useWebUrl();
  const name = VEHICLE_TYPE_NAMES[code][locale];

  return (
    <>
      <Link className="back-link" to={paths.fleet.getHref()}>
        <Icon name="arrowLeft" className="back-link__icon" />
        {t('form.back')}
      </Link>
      <PageHeader
        title={name}
        description={
          <Trans
            t={t}
            i18nKey="form.code"
            values={{ code }}
            components={{ code: <span className={styles['code']} /> }}
          />
        }
        action={
          webUrl === null ? null : (
            <a
              className="btn"
              href={new URL(`${WEB_PATH}#${code}`, webUrl).href}
              target="_blank"
              rel="noreferrer"
              aria-label={t('form.viewOnWebName', { name })}
            >
              <Icon name="externalLink" className="btn__icon" />
              {t('form.viewOnWeb')}
            </a>
          )
        }
      />
      <VehicleTypeEditor code={code} />
    </>
  );
}
