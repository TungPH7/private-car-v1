import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { PlaceDelete } from '@/features/places/components/place-delete';
import { PlaceForm } from '@/features/places/components/place-form';
import { usePlaceEditor } from '@/features/places/components/use-place-editor';

import styles from './place-edit-route.module.css';

const SKELETON_ROWS = [1, 2, 3] as const;

// The page of a place (ADM-ROUT04): the way back to Places (.3), the title (.4), then the form (.5–.16) of a new place
// at /places/new or of a saved one at /places/:placeId, and for a saved one its delete area (.17, .18). Once saved,
// the top bar shows "Đã lưu lúc <giờ>" (.2), and a new place moves to its own URL. Behind RequireModule('place') in
// src/app/routes.tsx.
export function PlaceEditRoute() {
  const { t } = useTranslation('places');
  const editor = usePlaceEditor();

  if (editor.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  return (
    <>
      <Link className="back-link" to={paths.places.getHref()}>
        <Icon name="arrowLeft" className="back-link__icon" />
        {t('form.back')}
      </Link>
      <PageHeader title={editor.title} />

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

      {editor.loadFailed ? (
        <div className={`card ${styles['loadError'] ?? ''}`}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {t('form.loadFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={editor.reload}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}

      {editor.isNew || editor.place ? (
        <PlaceForm key={editor.formKey} place={editor.place} />
      ) : null}

      {editor.place ? <PlaceDelete key={`delete-${editor.formKey}`} place={editor.place} /> : null}
    </>
  );
}
