import { useEffect } from 'react';

import { useHolidayTheme } from '@/features/site-settings/api/get-site-settings';

// Writes the holiday theme of the site settings to `data-holiday` on <html>, where tokens.css switches the orbs of the
// holiday theme (ADR-0003); DocumentTheme writes the other attribute, `data-mode`. index.html starts at `default`. A
// save of the Holiday theme page writes the new theme into the cached settings, so the admin changes at once (AC22).
// Renders nothing.
export function DocumentHoliday() {
  const holiday = useHolidayTheme();

  useEffect(() => {
    document.documentElement.dataset['holiday'] = holiday;
  }, [holiday]);

  return null;
}
