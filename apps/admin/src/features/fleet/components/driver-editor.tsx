import { type ReactNode } from 'react';

import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';

import { DriverForm } from './driver-form';
import styles from './driver-form.module.css';
import { useDriverLoad } from './use-driver-load';

const SKELETON_ROWS = [1, 2, 3] as const;

interface DriverEditorProps {
  /** The driver to edit, or null for a new one. */
  driverId: string | null;
  onCreated: (driverId: string) => void;
  /** What stands in place of the page when no driver has this id. */
  notFound: ReactNode;
}

// The page of a driver (ADM-FLT04.1): the way back to the list, then the form, with what stands in its place while the
// driver loads, or when it does not.
export function DriverEditor({ driverId, onCreated, notFound }: DriverEditorProps) {
  // The error summary speaks from the routes namespace. Loaded with the page: were it loaded by the first save that
  // fails its checks, the page would suspend there, and the summary would lose the focus.
  const { t } = useTranslation(['fleet', 'routes']);
  const load = useDriverLoad(driverId);

  if (load.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;
  if (load.notFound) return notFound;

  const isReady = driverId === null || load.driver !== undefined;

  return (
    <>
      <Link className="back-link" to={paths.fleetDrivers.getHref()}>
        <Icon name="arrowLeft" className="back-link__icon" />
        {t('driverForm.back')}
      </Link>
      {isReady ? (
        <DriverForm driver={load.driver ?? null} onCreated={onCreated} />
      ) : (
        <PageHeader title={t('tabs.drivers')} />
      )}
      {load.isLoading ? (
        <div className="card" aria-busy="true" aria-label={t('driverForm.loading')}>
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
