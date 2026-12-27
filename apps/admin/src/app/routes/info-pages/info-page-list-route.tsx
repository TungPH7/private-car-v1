import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';
import { InfoPageList } from '@/features/info-pages/components/info-page-list';

// The Information pages page (ADM-INFO01): its title and description (.1), then its tabs and the list of the five pages
// (.2–.5). Behind RequireModule('info-page') in src/app/routes.tsx: an account without info-page:manage gets the No
// access page.
export function InfoPageListRoute() {
  const { t } = useTranslation('info-pages');

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <InfoPageList />
    </>
  );
}
