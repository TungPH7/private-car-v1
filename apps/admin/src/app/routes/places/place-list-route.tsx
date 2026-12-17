import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { PlaceList } from '@/features/places/components/place-list';

// The Places page (ADM-ROUT03): its title and description (.3) with "Thêm địa điểm" (.4), then the list of the places
// (.5–.9). Behind RequireModule('place') in src/app/routes.tsx: an account without place:manage gets the No access page.
export function PlaceListRoute() {
  const { t } = useTranslation('places');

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
      <PlaceList />
    </>
  );
}
