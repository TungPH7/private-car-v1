import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';
import { HolidayThemePicker } from '@/features/holiday-theme/components/holiday-theme-picker';

// The Holiday theme page (ADM-SET01), the one page of the admin in the PCAR-8 Epic: its title and description
// (ADM-SET01.12), then the card that chooses and applies the holiday theme of the web and the admin (.13–.17).
export function HolidayThemeRoute() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader title={t('holidayTheme.title')} description={t('holidayTheme.description')} />
      <HolidayThemePicker />
    </>
  );
}
