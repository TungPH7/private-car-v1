import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { Icon } from '@/components/icon/icon';
import { type AdminPlace } from '@/features/places/api/places';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './place-delete.module.css';
import { routeNames, usePlaceDelete } from './use-place-delete';

const DELETE_ERROR_KEY = {
  failed: 'delete.errors.failed',
  forbidden: 'delete.errors.forbidden',
} as const;

interface PlaceDeleteProps {
  place: AdminPlace;
}

// ADM-ROUT04.17: the card "Xóa địa điểm" at the end of the page of a saved place, with its .btn--danger and the
// confirmation of ConfirmDialog. ADM-ROUT04.18: the message under the button when routes use the place, naming them.
// The names are no links yet: the page of a route (ADM-ROUT02) comes with the Story "Thêm và sửa tuyến".
export function PlaceDelete({ place }: PlaceDeleteProps) {
  const { t } = useTranslation('places');
  const { locale } = useLocale();
  const titleId = useId();
  const area = usePlaceDelete(place);
  const name = place.translations[locale].name;

  return (
    <>
      <section className={`card ${styles['area'] ?? ''}`} aria-labelledby={titleId}>
        <div className="card__head">
          <div>
            <h2 id={titleId} className="card__title">
              {t('delete.title')}
            </h2>
            <p className="card__desc">{t('delete.description')}</p>
          </div>
        </div>
        <div className={styles['body']}>
          <button type="button" className="btn btn--danger" onClick={area.requestDelete}>
            {t('delete.button')}
          </button>

          {area.blockingRoutes ? (
            <p className="alert" role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t('delete.inUse', {
                name,
                routes: routeNames(area.blockingRoutes, locale, (origin, destination) =>
                  t('delete.route', { origin, destination }),
                ),
              })}
            </p>
          ) : null}

          {area.errorKey ? (
            <p className="alert" role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t(DELETE_ERROR_KEY[area.errorKey])}
            </p>
          ) : null}
        </div>
      </section>

      {/* Outside the card: .card > * would make it relative, and a modal dialog must stay fixed over the page. */}
      <ConfirmDialog
        open={area.confirmOpen}
        title={t('delete.confirmTitle', { name })}
        description={t('delete.confirmDescription')}
        confirmLabel={t('delete.confirm')}
        pending={area.isDeleting}
        onConfirm={area.confirmDelete}
        onCancel={area.cancelDelete}
      />
    </>
  );
}
