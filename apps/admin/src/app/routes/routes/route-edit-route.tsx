import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { RouteForm } from '@/features/routes/components/route-form';
import { useRouteEditor } from '@/features/routes/components/use-route-editor';

import styles from './route-edit-route.module.css';

const SKELETON_ROWS = [1, 2, 3] as const;

// The page of a route (ADM-ROUT02): the way back to Routes (.3), the title and its description (.4), then the form
// (.5–.25) of a new route at /routes/new or of a saved one at /routes/:routeId. Once saved, the top bar shows "Đã lưu lúc
// <giờ>" (.2), and a new route moves to its own URL. Behind RequireModule('route') in src/app/routes.tsx.
export function RouteEditRoute() {
  const { t } = useTranslation('routes');
  const editor = useRouteEditor();

  if (editor.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  const failure = editor.loadFailed ? t('form.loadFailed') : t('form.placesFailed');

  return (
    <>
      <Link className="back-link" to={paths.routes.getHref()}>
        <Icon name="arrowLeft" className="back-link__icon" />
        {t('form.back')}
      </Link>
      <PageHeader title={editor.title} description={t('form.description')} />

      {editor.isLoading ? (
        <div className="card" aria-busy="true" aria-label={t('form.loading')}>
          {SKELETON_ROWS.map((row) => (
            <span key={row} className="skeleton skeleton--row" />
          ))}
        </div>
      ) : null}

      {editor.notFound ? (
        <p className="alert" role="alert">
          <Icon name="alertCircle" className="alert__icon" />
          {t('form.notFound')}
        </p>
      ) : null}

      {editor.loadFailed || editor.placesFailed ? (
        <div className={`card ${styles['loadError'] ?? ''}`}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {failure}
          </p>
          <button type="button" className="btn btn--sm" onClick={editor.reload}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}

      {editor.isReady ? (
        <RouteForm key={editor.formKey} route={editor.route} places={editor.places} />
      ) : null}
    </>
  );
}
