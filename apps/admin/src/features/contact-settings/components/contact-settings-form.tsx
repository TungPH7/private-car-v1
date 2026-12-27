import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { SaveBar } from '@/components/form/save-bar';
import { ImageUpload } from '@/features/images/components/image-upload';
import { MAX_IMAGE_BYTES } from '@/features/images/model/image-file-rules';
import { RouteErrorSummary } from '@/features/routes/components/route-error-summary';

import { type AdminContactSettings } from '../api/contact-settings';
import { QR_FIELD } from '../model/contact-settings-rules';
import { AddressCard } from './address-card';
import { ChannelsCard } from './channels-card';
import styles from './contact-settings-form.module.css';
import { OpeningMessageCard } from './opening-message-card';
import { SettingsCard } from './settings-card';
import { SuggestedAppsCard } from './suggested-apps-card';
import { useContactSettingsForm } from './use-contact-settings-form';
import { useContactSettingsText } from './use-contact-settings-text';

const BYTES_PER_MB = 1024 * 1024;

// The form of the contact channels (ADM-SET03.2–.8): the error summary, the channels, the QR code and the opening
// message in one column, the address and the first apps in the other, then the save bar. use-contact-settings-form.ts
// holds the logic.
export function ContactSettingsForm({ settings }: { settings: AdminContactSettings }) {
  const { t } = useTranslation('contact-settings');
  const form = useContactSettingsForm(settings);
  const text = useContactSettingsText(form.image.error);

  return (
    <>
      <form noValidate onSubmit={form.submit}>
        {form.errors.length > 0 ? (
          <div className={styles['summary']}>
            <RouteErrorSummary
              errors={form.errors}
              summaryRef={form.summaryRef}
              lineOf={text.summaryOf}
              idOf={form.idOf}
              onGo={form.goToField}
            />
          </div>
        ) : null}

        <div className={styles['columns']}>
          <div className={styles['column']}>
            <ChannelsCard form={form} text={text} />
            <SettingsCard title={t('qr.title')} description={t('qr.description')}>
              <ImageUpload
                upload={form.image}
                label={t('qr.label')}
                description={t('qr.purpose')}
                emptyText={t('qr.empty')}
                buttonId={form.idOf(QR_FIELD)}
                frame="whole"
                hint={t('qr.hint', { mb: MAX_IMAGE_BYTES / BYTES_PER_MB })}
                removeLabel={t('qr.remove')}
              />
            </SettingsCard>
            <OpeningMessageCard form={form} text={text} />
          </div>
          <div className={styles['column']}>
            <AddressCard form={form} text={text} />
            <SuggestedAppsCard />
          </div>
        </div>

        <SaveBar
          unsaved={form.unsaved}
          savedAt={form.savedAt}
          saving={form.isSaving}
          held={form.image.isUploading}
          error={form.saveErrorKey ? t(form.saveErrorKey) : null}
          onDiscard={form.discard}
        />
      </form>
      <ConfirmDialog {...form.guard} />
    </>
  );
}
