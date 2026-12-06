import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';

// The Holiday theme page (ADM-SET01), the one page of the admin in the PCAR-8 Epic: its title and description
// (ADM-SET01.12) in the frame of the admin. The theme picker comes with the Story "Theme dịp lễ".
export function HolidayThemeRoute() {
  const { t } = useTranslation();

  return <PageHeader title={t('holidayTheme.title')} description={t('holidayTheme.description')} />;
}
