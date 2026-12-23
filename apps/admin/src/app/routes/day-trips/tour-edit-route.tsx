import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import routeStyles from '@/features/routes/components/route-form.module.css';
import { TourForm } from '@/features/tours/components/tour-form';
import { useTourEditor } from '@/features/tours/components/use-tour-editor';

const SKELETON_ROWS = [1, 2, 3] as const;

// The page of a tour (ADM-TRIP02): the way back to Day trips (.3), the title and its description (.4), then the form
// (.5–.25) of a new tour at /day-trips/new or of a saved one at /day-trips/:tourId. Once saved, the top bar shows "Đã lưu
// lúc <giờ>" (.2), and a new tour moves to its own URL. Behind RequireModule('tour') in src/app/routes.tsx.
export function TourEditRoute() {
  const { t } = useTranslation('tours');
  const editor = useTourEditor();

  if (editor.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  return (
    <>
      <Link className="back-link" to={paths.dayTrips.getHref()}>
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
        <div className={`card ${routeStyles['saveError'] ?? ''}`}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {t(editor.loadFailed ? 'form.loadFailed' : 'form.placesFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={editor.reload}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}

      {editor.isReady ? (
        <TourForm key={editor.formKey} tour={editor.tour} places={editor.places} />
      ) : null}
    </>
  );
}
