import { useTranslation } from 'react-i18next';

// The Holiday theme page (ADM-SET01), the one page of the admin in the PCAR-8 Epic. For now only its
// title: the frame of the admin and the theme picker come with their own Stories.
export function HolidayThemeRoute() {
  const { t } = useTranslation();

  return (
    <section>
      <h1>{t('holidayTheme.title')}</h1>
    </section>
  );
}
