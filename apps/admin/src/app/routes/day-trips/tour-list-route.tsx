import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { TourList } from '@/features/tours/components/tour-list';

// The Day trips page (ADM-TRIP01): its title and description (.3) with "Thêm tour" (.4), then the list of the tours
// with their order (.5–.13). Behind RequireModule('tour') in src/app/routes.tsx: an account without tour:manage gets the
// No access page.
export function TourListRoute() {
  const { t } = useTranslation('tours');

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <Link className="btn btn--primary" to={paths.dayTrip.getHref(paths.dayTrip.newId)}>
            <Icon name="plus" className="btn__icon" />
            {t('add')}
          </Link>
        }
      />
      <TourList />
    </>
  );
}
