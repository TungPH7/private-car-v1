import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { DriverList } from '@/features/fleet/components/driver-list';

// The Fleet page on its tab of the drivers (ADM-FLT03): its title and description, "Thêm tài xế" (.1), then its tabs and
// the list of the drivers (.2, .3, .6). Behind RequireModule('fleet') in src/app/routes.tsx: an account without
// fleet:manage gets the No access page.
export function DriverListRoute() {
  const { t } = useTranslation('fleet');

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <Link
            className="btn btn--primary"
            to={paths.fleetDriver.getHref(paths.fleetDriver.newId)}
          >
            <Icon name="plus" className="btn__icon" />
            {t('driverList.add')}
          </Link>
        }
      />
      <DriverList />
    </>
  );
}
