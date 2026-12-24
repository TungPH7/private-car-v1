import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';
import { PackageTable } from '@/features/hourly-packages/components/package-table';

// The Hourly car hire page (ADM-TRIP03): its title and description (.3), then every package in one form (.4–.15). Behind
// RequireModule('hourly-hire') in src/app/routes.tsx: an account without hourly-hire:manage gets the No access page.
export function HourlyPackagesRoute() {
  const { t } = useTranslation('hourly-packages');

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <PackageTable />
    </>
  );
}
