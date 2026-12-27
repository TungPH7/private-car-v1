import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';

import { ContactSettingsForm } from './contact-settings-form';
import styles from './contact-settings-form.module.css';
import { useContactSettingsLoad } from './use-contact-settings-load';

const SKELETON_ROWS = [1, 2, 3, 4] as const;

// The form of the contact channels (ADM-SET03) with what stands in its place while it loads, or when it does not.
export function ContactSettingsEditor() {
  // The error summary speaks from the routes namespace. Loaded with the page: were it loaded by the first save that
  // fails its checks, the page would suspend there, and the summary would lose the focus.
  const { t } = useTranslation(['contact-settings', 'routes']);
  const load = useContactSettingsLoad();

  if (load.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;
  if (load.saved) return <ContactSettingsForm settings={load.saved} />;

  return (
    <>
      {load.isLoading ? (
        <div className="card" aria-busy="true" aria-label={t('loading')}>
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
