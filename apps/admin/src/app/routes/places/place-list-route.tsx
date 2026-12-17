import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { PlaceList } from '@/features/places/components/place-list';
import { usePlaceDeletedNotice } from '@/features/places/components/use-place-delete';

import styles from './place-list-route.module.css';

// The Places page (ADM-ROUT03): its title and description (.3) with "Thêm địa điểm" (.4), then the list of the places
// (.5–.9). Behind RequireModule('place') in src/app/routes.tsx: an account without place:manage gets the No access page.
// Opened by the delete of a place, it says "Đã xóa địa điểm" on the status line (ADM-ROUT04.17).
export function PlaceListRoute() {
  const { t } = useTranslation('places');
  const deleted = usePlaceDeletedNotice();

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <Link className="btn btn--primary" to={paths.place.getHref(paths.place.newId)}>
            <Icon name="plus" className="btn__icon" />
            {t('add')}
          </Link>
        }
      />
      {/* The status line of ADM-SET01.10 below 761px; the top bar shows it from 761px. */}
      <p className={styles['status']} role="status">
        {deleted ? (
          <>
            <span className="status-dot" aria-hidden="true" />
            {t('shell.notice.placeDeleted', { ns: 'common' })}
          </>
        ) : null}
      </p>
      <PlaceList />
    </>
  );
}
