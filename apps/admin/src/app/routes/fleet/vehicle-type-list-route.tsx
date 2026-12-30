import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';
import { VehicleTypeList } from '@/features/fleet/components/vehicle-type-list';

// The Fleet page (ADM-FLT01): its title and description (.1), then its tabs and the list of the vehicle types (.2–.4).
// Behind RequireModule('fleet') in src/app/routes.tsx: an account without fleet:manage gets the No access page.
export function VehicleTypeListRoute() {
  const { t } = useTranslation('fleet');

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <VehicleTypeList />
    </>
  );
}
