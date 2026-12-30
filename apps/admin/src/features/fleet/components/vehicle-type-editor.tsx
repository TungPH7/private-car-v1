import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';
import { type VehicleType } from '@/features/routes/api/routes';

import { useVehicleTypeLoad } from './use-vehicle-type-load';
import { VehicleTypeForm } from './vehicle-type-form';
import styles from './vehicle-type-form.module.css';

const SKELETON_ROWS = [1, 2, 3] as const;

// The form of a vehicle type (ADM-FLT02) with what stands in its place while the vehicle type loads, or when it does not.
export function VehicleTypeEditor({ code }: { code: VehicleType }) {
  // The error summary speaks from the routes namespace. Loaded with the page: were it loaded by the first save that
  // fails its checks, the page would suspend there, and the summary would lose the focus.
  const { t } = useTranslation(['fleet', 'routes']);
  const load = useVehicleTypeLoad(code);

  if (load.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;
  if (load.saved) return <VehicleTypeForm vehicleType={load.saved} />;

  return (
    <>
      {load.isLoading ? (
        <div className="card" aria-busy="true" aria-label={t('form.loading')}>
          {SKELETON_ROWS.map((row) => (
            <span key={row} className="skeleton skeleton--row" />
          ))}
        </div>
      ) : null}
      {load.loadFailed ? (
        <div className={`card ${styles['loadError'] ?? ''}`}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {t('errors.loadFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={load.retry}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}
    </>
  );
}
