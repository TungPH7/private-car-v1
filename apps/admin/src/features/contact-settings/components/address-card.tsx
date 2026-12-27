import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { TextField } from '@/components/form/text-field';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';

import { REPLY_TIMES } from '../model/contact-settings-rules';
import styles from './address-card.module.css';
import { SettingsCard } from './settings-card';
import { type ContactSettingsFormModel } from './use-contact-settings-form';
import { type ContactSettingsText } from './use-contact-settings-text';

const NS = 'contact-settings';

interface AddressCardProps {
  form: ContactSettingsFormModel;
  text: ContactSettingsText;
}

/** ADM-SET03.6: the address, the map and the hours of the page Contact; each may be left out. */
export function AddressCard({ form, text }: AddressCardProps) {
  const { t } = useTranslation(NS);
  const hoursId = useId();
  const addressError = form.errorAt('address');
  const mapId = form.idOf('mapEmbedUrl');
  const mapError = form.errorAt('mapEmbedUrl');

  return (
    <SettingsCard title={t('address.title')} description={t('address.description')}>
      <div className={styles['fields']}>
        <TextField
          id={form.idOf('address')}
          label={t('address.address')}
          type="text"
          autoComplete="off"
          value={form.values.address}
          error={addressError && text.messageOf(addressError)}
          onChange={(event) => form.setText('address', event.target.value)}
        />

        <div className="field">
          <label className="field__label" htmlFor={mapId}>
            {t('address.map')}
          </label>
          {/* Not a type="url" field: it takes the whole embed code too. */}
          <input
            id={mapId}
            className="input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={form.values.mapEmbedUrl}
            aria-invalid={mapError !== undefined || undefined}
            aria-describedby={describedBy(
              `${mapId}-hint`,
              mapError !== undefined && `${mapId}-error`,
            )}
            onChange={(event) => form.setText('mapEmbedUrl', event.target.value)}
            onBlur={form.tidyMap}
          />
          <p id={`${mapId}-hint`} className="field__hint">
            {t('address.mapHint')}
          </p>
          <FieldError id={`${mapId}-error`} message={mapError && text.messageOf(mapError)} />
        </div>

        <div className="field" role="group" aria-labelledby={hoursId}>
          <span id={hoursId} className="field__label">
            {t('address.hours')}
          </span>
          <div className={styles['hours']}>
            <TimeSelect form={form} text={text} end="from" hintId={`${hoursId}-hint`} />
            <TimeSelect form={form} text={text} end="to" hintId={`${hoursId}-hint`} />
          </div>
          <p id={`${hoursId}-hint`} className="field__hint">
            {t('address.hoursHint')}
          </p>
        </div>
      </div>
    </SettingsCard>
  );
}

/** The key of each end of the hours in the values of the form. */
const HOUR_KEYS = { from: 'replyFrom', to: 'replyTo' } as const;

interface TimeSelectProps extends AddressCardProps {
  end: keyof typeof HOUR_KEYS;
  hintId: string;
}

function TimeSelect({ form, text, end, hintId }: TimeSelectProps) {
  const { t } = useTranslation(NS);
  const field = `replyHours.${end}` as const;
  const id = form.idOf(field);
  const key = HOUR_KEYS[end];
  const error = form.errorAt(field);

  return (
    <div className="field">
      <select
        id={id}
        className="select"
        value={form.values[key]}
        aria-label={t(`address.${end}`)}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={describedBy(hintId, error !== undefined && `${id}-error`)}
        onChange={(event) => form.setText(key, event.target.value)}
      >
        <option value="">{t('address.noTime')}</option>
        {REPLY_TIMES.map((time) => (
          <option key={time} value={time}>
            {time}
          </option>
        ))}
      </select>
      <FieldError id={`${id}-error`} message={error && text.messageOf(error)} />
    </div>
  );
}
