import { Fragment, useId } from 'react';

import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';
import { type AdminPlace, type PlaceUses } from '@/features/places/api/places';
import { tourNameOf } from '@/features/tours/model/tour-name';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './place-delete.module.css';
import { usePlaceDelete } from './use-place-delete';

const DELETE_ERROR_KEY = {
  failed: 'delete.errors.failed',
  forbidden: 'delete.errors.forbidden',
} as const;

interface PlaceDeleteProps {
  place: AdminPlace;
}

// ADM-ROUT04.17: the card "Xóa địa điểm" at the end of the page of a saved place, with its .btn--danger and the
// confirmation of ConfirmDialog. ADM-ROUT04.18: the message under the button when routes or tours use the place, naming
// them, each name a link to its form.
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

          {area.blockedBy ? <PlaceInUse name={name} uses={area.blockedBy} /> : null}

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

interface PlaceUse {
  id: string;
  /** The sentence part that names it, with its link in <use>. */
  textKey: 'delete.byRoute' | 'delete.byTour';
  href: string;
  name: string;
  /** The language of the name when it is not the one of the admin, as of a tour with no name in it yet. */
  lang?: string | undefined;
}

// ADM-ROUT04.18: "Chưa xóa được "Huế" vì đang dùng ở: tuyến Huế → Hội An; tour Huế City Tour – 3 Điểm." The names of the
// tours follow the Day trips page (ADM-TRIP01.8).
function PlaceInUse({ name, uses }: { name: string; uses: PlaceUses }) {
  const { t } = useTranslation('places');
  const { locale } = useLocale();
  const items: PlaceUse[] = [
    ...uses.routes.map((route) => ({
      id: route.id,
      textKey: 'delete.byRoute' as const,
      href: paths.route.getHref(route.id),
      name: t('delete.route', {
        origin: route.origin[locale],
        destination: route.destination[locale],
      }),
    })),
    ...uses.tours.map((tour) => {
      const tourName = tourNameOf(tour.names, locale);
      return {
        id: tour.id,
        textKey: 'delete.byTour' as const,
        href: paths.dayTrip.getHref(tour.id),
        name: tourName?.text ?? t('delete.unnamedTour'),
        lang: tourName && tourName.language !== locale ? tourName.language : undefined,
      };
    }),
  ];
  const list = items.map((item, index) => (
    <Fragment key={item.id}>
      {index > 0 ? t('delete.separator') : null}
      <Trans
        t={t}
        i18nKey={item.textKey}
        components={{
          use: (
            <Link to={item.href} lang={item.lang}>
              {item.name}
            </Link>
          ),
        }}
      />
    </Fragment>
  ));

  return (
    <p className="alert" role="alert">
      <Icon name="alertCircle" className="alert__icon" />
      {/* One flex item, so the sentence wraps as text around its links. */}
      <span className={styles['inUse']}>
        <Trans
          t={t}
          i18nKey="delete.inUse"
          values={{ name }}
          components={{ uses: <Fragment>{list}</Fragment> }}
        />
      </span>
    </p>
  );
}
