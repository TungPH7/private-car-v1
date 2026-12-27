import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';
import { BrandForm } from '@/features/brand/components/brand-form';

// The Brand page (ADM-SET04): its title and description (.1), then the brand name and the contact email of the web with
// their preview (.2–.6). Behind RequireModule('site-settings') in src/app/routes.tsx: an account without
// site-settings:manage gets the No access page.
export function BrandRoute() {
  const { t } = useTranslation('brand');

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <BrandForm />
    </>
  );
}
