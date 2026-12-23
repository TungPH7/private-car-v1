import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';
import { TourList } from '@/features/tours/components/tour-list';

// The Day trips page (ADM-TRIP01): its title and description (.3), then the list of the tours with their order
// (.5–.13). Behind RequireModule('tour') in src/app/routes.tsx: an account without tour:manage gets the No access page.
// "Thêm tour" (.4) comes with the form it opens (ADM-TRIP02, PCAR-124).
export function TourListRoute() {
  const { t } = useTranslation('tours');

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <TourList />
    </>
  );
}
