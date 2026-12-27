import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/shell/page-header';
import { ContactSettingsEditor } from '@/features/contact-settings/components/contact-settings-editor';

// The page of the contact channels (ADM-SET03) at /settings/contact-channels: the title (.1), then the form (.2–.8).
// Behind RequireModule('site-settings') in src/app/routes.tsx.
export function ContactChannelsRoute() {
  const { t } = useTranslation('contact-settings');
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <ContactSettingsEditor />
    </>
  );
}
