import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';
import { ExchangeRateForm } from '@/features/exchange-rate/components/exchange-rate-form';

// The Exchange rate page (ADM-SET02): its title and description (.3), then the card of the USD exchange rate (.4–.9).
// Behind RequireModule('exchange-rate') in src/app/routes.tsx: an account without exchange-rate:manage gets the No
// access page.
export function ExchangeRateRoute() {
  const { t } = useTranslation('exchange-rate');

  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <ExchangeRateForm />
    </>
  );
}
