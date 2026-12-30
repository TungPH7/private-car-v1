import { useTranslation } from 'react-i18next';

import { TextField } from '@/components/form/text-field';
import { CONTENT_LOCALE_NAMES, CONTENT_LOCALES } from '@/config/content-locales';
import { SettingsCard } from '@/features/contact-settings/components/settings-card';
import { ImageUpload } from '@/features/images/components/image-upload';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';
import { formatDay } from '@/lib/i18n/format-date';
import { useLocale } from '@/lib/i18n/use-locale';

import { HOME_PLACES } from '../api/drivers';
import { type DriverField, PHOTO_FIELD } from '../model/driver-rules';
import styles from './driver-form.module.css';
import { type DriverFormModel } from './use-driver-form';

const NS = 'fleet';

interface DriverDetailsCardProps {
  form: DriverFormModel;
  /** The id of a field and what is wrong with it. */
  partsOf: (field: DriverField) => { id: string; error: string | undefined };
}

// ADM-FLT04.2–.7: the portrait, the first name, the first year of driving, where the driver lives, the languages they
// speak and their consent.
export function DriverDetailsCard({ form, partsOf }: DriverDetailsCardProps) {
  const { t } = useTranslation(NS);
  const { values } = form;
  const photo = partsOf(PHOTO_FIELD);
  const homePlace = partsOf('homePlace');

  return (
    <SettingsCard title={t('driverForm.details')}>
      <div className={styles['fields']}>
        <ImageUpload
          upload={form.image}
          label={t('driverForm.photo')}
          description={t('driverForm.photoDescription')}
          emptyText={t('driverForm.noPhoto')}
          buttonId={photo.id}
          frame="round"
          removeLabel={t('driverForm.removePhoto')}
          fieldError={photo.error}
        />
        <TextField
          {...partsOf('firstName')}
          label={t('driverForm.firstName')}
          hint={t('driverForm.firstNameHint')}
          autoComplete="off"
          value={values.firstName}
          onChange={(event) => form.setFirstName(event.target.value)}
        />
        <div className={styles['pair']}>
          <TextField
            {...partsOf('drivingSince')}
            label={t('driverForm.drivingSince')}
            hint={t('driverForm.drivingSinceHint')}
            inputMode="numeric"
            autoComplete="off"
            value={values.drivingSince}
            onChange={(event) => form.setDrivingSince(event.target.value)}
          />
          <div className="field">
            <label className="field__label" htmlFor={homePlace.id}>
              {t('driverForm.homePlace')}
            </label>
            <select
              id={homePlace.id}
              className="select"
              value={values.homePlace}
              aria-invalid={homePlace.error !== undefined || undefined}
              aria-describedby={describedBy(
                homePlace.error !== undefined && `${homePlace.id}-error`,
              )}
              onChange={(event) =>
                form.setHomePlace(HOME_PLACES.find((one) => one === event.target.value) ?? '')
              }
            >
              <option value="">{t('driverForm.chooseHomePlace')}</option>
              {HOME_PLACES.map((one) => (
                <option key={one} value={one}>
                  {t(`driverForm.homePlaces.${one}`)}
                </option>
              ))}
            </select>
            <FieldError id={`${homePlace.id}-error`} message={homePlace.error} />
          </div>
        </div>
        <SpokenLanguagesField form={form} {...partsOf('languages')} />
        <ConsentField form={form} {...partsOf('hasConsent')} />
      </div>
    </SettingsCard>
  );
}

interface FieldPartProps {
  form: DriverFormModel;
  id: string;
  error: string | undefined;
}

/** ADM-FLT04.6: a box per language, named in that language. The first one has the id of the field. */
function SpokenLanguagesField({ form, id, error }: FieldPartProps) {
  const { t } = useTranslation(NS);
  return (
    <fieldset
      className={styles['languages']}
      aria-describedby={describedBy(error !== undefined && `${id}-error`)}
    >
      <legend className="field__label">{t('driverForm.languages')}</legend>
      <ul className="choices choices--two">
        {CONTENT_LOCALES.map((locale, index) => (
          <li key={locale}>
            <label className="choice">
              <input
                id={index === 0 ? id : undefined}
                type="checkbox"
                className="choice__input"
                checked={form.values.languages.includes(locale)}
                onChange={(event) => form.setLanguage(locale, event.target.checked)}
              />
              <span lang={locale}>{CONTENT_LOCALE_NAMES[locale]}</span>
            </label>
          </li>
        ))}
      </ul>
      <FieldError id={`${id}-error`} message={error} />
    </fieldset>
  );
}

/** ADM-FLT04.7: the consent the web needs, with the day the driver gave it once it is saved. */
function ConsentField({ form, id, error }: FieldPartProps) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  const { hasConsent } = form.values;
  // A date alone, with no time: in UTC, it is the same day on every device.
  const consentedOn = form.saved?.consentedOn ?? null;
  const day = hasConsent && consentedOn !== null ? formatDay(consentedOn, locale, 'UTC') : null;

  return (
    <div className="field">
      <label className="consent">
        <input
          id={id}
          type="checkbox"
          className="consent__input"
          checked={hasConsent}
          aria-invalid={error !== undefined || undefined}
          aria-describedby={describedBy(
            day !== null && `${id}-day`,
            error !== undefined && `${id}-error`,
          )}
          onChange={(event) => form.setConsent(event.target.checked)}
        />
        <span>{t('driverForm.consent')}</span>
      </label>
      {day === null ? null : (
        <p id={`${id}-day`} className="field__hint">
          {t('driverForm.consentedOn', { day })}
        </p>
      )}
      {/* Always in the page, so a screen reader reads it the moment the switch goes off. */}
      <p className={styles['notice']} role="status">
        {form.hiddenWithoutConsent ? t('driverForm.hiddenWithoutConsent') : null}
      </p>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
