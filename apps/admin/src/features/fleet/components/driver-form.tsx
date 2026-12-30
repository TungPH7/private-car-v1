import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { SaveBar } from '@/components/form/save-bar';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { SettingsCard } from '@/features/contact-settings/components/settings-card';
import { RouteErrorSummary } from '@/features/routes/components/route-error-summary';

import { type AdminDriver } from '../api/drivers';
import { type DriverField } from '../model/driver-rules';
import { DriverDetailsCard } from './driver-details-card';
import styles from './driver-form.module.css';
import { DriverIntroductionCard } from './driver-introduction-card';
import { type DriverFormModel, useDriverForm } from './use-driver-form';
import { useDriverText } from './use-driver-text';

const NS = 'fleet';

interface DriverFormProps {
  /** The driver the form opens on, or null for a new one. */
  driver: AdminDriver | null;
  /** Called once, with the id the api gave a new driver. */
  onCreated: (driverId: string) => void;
}

// The form of a driver (ADM-FLT04): the title, from what is saved, the error summary, the cards of the details, of the
// introduction and of the web, then the save bar. use-driver-form.ts holds the logic.
export function DriverForm({ driver, onCreated }: DriverFormProps) {
  const { t } = useTranslation(NS);
  const form = useDriverForm(driver, onCreated);
  const text = useDriverText({ imageError: form.image.error, lastYear: form.lastYear });

  const partsOf = (field: DriverField) => {
    const error = form.errorAt(field);
    return { id: form.idOf(field), error: error && text.messageOf(error) };
  };

  return (
    <>
      <PageHeader
        title={form.saved?.firstName ?? t('driverForm.newTitle')}
        description={t(form.saved?.isVisible ? 'driverForm.shown' : 'driverForm.hidden')}
      />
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
          <div className={styles['main']}>
            <DriverDetailsCard form={form} partsOf={partsOf} />
            <DriverIntroductionCard form={form} partsOf={partsOf} />
          </div>
          <VisibleCard form={form} />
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

/**
 * ADM-FLT04.11: whether the web shows the driver. The switch is never held here: a save of a driver the web cannot show
 * yet says at each field what is missing.
 */
function VisibleCard({ form }: { form: DriverFormModel }) {
  const { t } = useTranslation(NS);
  const noteId = useId();
  const { isVisible } = form.values;
  return (
    <SettingsCard title={t('driverForm.visible')}>
      <div className={styles['visible']}>
        <div className={styles['switchRow']}>
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={isVisible}
            aria-label={t('driverForm.visible')}
            aria-describedby={noteId}
            onClick={() => form.setVisible(!isVisible)}
          >
            <span className="switch__knob" />
          </button>
          <span>{t(isVisible ? 'driverForm.on' : 'driverForm.off')}</span>
        </div>
        <p id={noteId} className="note">
          <Icon name="info" className="note__icon" />
          <span>{t('driverForm.visibleNote')}</span>
        </p>
      </div>
    </SettingsCard>
  );
}
