import { useEffect } from 'react';

import { useColorMode } from '@/stores/theme/use-color-mode';

// Writes the colour mode in effect to `data-mode` on <html>, where tokens.css switches between the light and the dark
// tokens (ADR-0003). `data-holiday` is the other attribute, which DocumentHoliday of the site settings writes.
// Renders nothing.
export function DocumentTheme() {
  const mode = useColorMode();

  useEffect(() => {
    document.documentElement.dataset['mode'] = mode;
  }, [mode]);

  return null;
}
