import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';

import { type InfoPageCode } from '../api/info-pages';
import { InfoPageForm } from './info-page-form';
import styles from './info-page-form.module.css';
import { useInfoPageLoad } from './use-info-page-load';

const SKELETON_ROWS = [1, 2, 3] as const;

// The form of an information page (ADM-INFO02) with what stands in its place while the page loads, or when it does not.
export function InfoPageEditor({ page }: { page: InfoPageCode }) {
  // The error summary speaks from the routes namespace. Loaded with the page: were it loaded by the first save that
  // fails its checks, the page would suspend there, and the summary would lose the focus.
  const { t } = useTranslation(['info-pages', 'routes']);
  const load = useInfoPageLoad(page);

  if (load.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;
  if (load.saved) return <InfoPageForm page={load.saved} />;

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
            {t('errors.pageFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={load.retry}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}
    </>
  );
}
