import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import { SaveBar } from '@/components/form/save-bar';
import { TextField } from '@/components/form/text-field';
import { CONTENT_LOCALE_NAMES, CONTENT_LOCALES, isContentLocale } from '@/config/content-locales';
import { SettingsCard } from '@/features/contact-settings/components/settings-card';
import { ImageUpload } from '@/features/images/components/image-upload';
import { type VehicleType } from '@/features/routes/api/routes';
import { RouteErrorSummary } from '@/features/routes/components/route-error-summary';

import { type AdminVehicleType, AMENITIES } from '../api/vehicle-types';
import { VEHICLE_TYPE_NAMES } from '../model/vehicle-type-names';
import { BAG_FIELDS, IMAGE_FIELD, type VehicleTypeField } from '../model/vehicle-type-rules';
import { useVehicleTypeForm, type VehicleTypeFormModel } from './use-vehicle-type-form';
import { useVehicleTypeText } from './use-vehicle-type-text';
import styles from './vehicle-type-form.module.css';

const NS = 'fleet';

// The form of a vehicle type (ADM-FLT02.2–.6): the error summary, the cards of the photo, of the name and the model, of
// the capacity and of the amenities, then the save bar. use-vehicle-type-form.ts holds the logic.
export function VehicleTypeForm({ vehicleType }: { vehicleType: AdminVehicleType }) {
  const { t } = useTranslation(NS);
  const form = useVehicleTypeForm(vehicleType);
  const text = useVehicleTypeText(form.image.error);

  /** The id and the error of a field, as TextField takes them. */
  const partsOf = (field: VehicleTypeField) => {
    const error = form.errorAt(field);
    return { id: form.idOf(field), error: error && text.messageOf(error) };
  };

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
          <div className={styles['main']}>
            <SettingsCard title={t('imageCard.title')}>
              <ImageUpload
                upload={form.image}
                label={t('imageCard.label')}
                description={t('imageCard.description')}
                emptyText={t('imageCard.empty')}
                buttonId={form.idOf(IMAGE_FIELD)}
                frame="wide"
                removeLabel={t('imageCard.remove')}
              />
            </SettingsCard>
            <ModelCard code={vehicleType.code} form={form} partsOf={partsOf} />
            {/* ADM-FLT02.4 */}
            <SettingsCard title={t('capacityCard.title')}>
              <div className={styles['capacity']}>
                <TextField
                  id={`${form.idOf('largeSuitcases')}-passengers`}
                  label={t('capacityCard.passengers')}
                  value={vehicleType.passengers}
                  readOnly
                />
                {BAG_FIELDS.map((field) => (
                  <TextField
                    key={field}
                    {...partsOf(field)}
                    label={t(`capacityCard.${field}`)}
                    inputMode="numeric"
                    autoComplete="off"
                    value={form.values[field]}
                    onChange={(event) => form.setBags(field, event.target.value)}
                  />
                ))}
              </div>
            </SettingsCard>
          </div>
          <AmenitiesCard form={form} />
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

interface ModelCardProps {
  code: VehicleType;
  form: VehicleTypeFormModel;
  partsOf: (field: VehicleTypeField) => { id: string; error: string | undefined };
}

/** ADM-FLT02.3: a tab per language, with the name of the car on the web, read only, and its model. */
function ModelCard({ code, form, partsOf }: ModelCardProps) {
  const { t } = useTranslation(NS);

  const tabs: LanguageTab[] = CONTENT_LOCALES.map((locale) => {
    const status = form.values.models[locale].trim() === '' ? 'incomplete' : 'complete';
    return {
      value: locale,
      code: locale.toUpperCase(),
      name: CONTENT_LOCALE_NAMES[locale],
      status,
      statusLabel: t(`modelCard.tabStatus.${status}`),
      invalid: form.errorAt(`models.${locale}`) !== undefined,
    };
  });

  return (
    <SettingsCard title={t('modelCard.title')} description={t('modelCard.description')}>
      <LanguageTabs
        label={t('modelCard.byLanguage')}
        tabs={tabs}
        selected={form.tab}
        onSelect={(value) => {
          if (isContentLocale(value)) form.selectTab(value);
        }}
        renderPanel={({ value }) =>
          isContentLocale(value) ? (
            <>
              <TextField
                id={`${form.idOf(`models.${value}`)}-name`}
                label={t('modelCard.name')}
                hint={t('modelCard.nameHint')}
                value={VEHICLE_TYPE_NAMES[code][value]}
                readOnly
              />
              <TextField
                {...partsOf(`models.${value}`)}
                label={t('modelCard.model')}
                hint={t('modelCard.modelHint')}
                autoComplete="off"
                value={form.values.models[value]}
                onChange={(event) => form.setModel(value, event.target.value)}
              />
            </>
          ) : null
        }
      />
    </SettingsCard>
  );
}

/** ADM-FLT02.5: the amenities the web lists, each a box to tick. */
function AmenitiesCard({ form }: { form: VehicleTypeFormModel }) {
  const { t } = useTranslation(NS);
  return (
    <SettingsCard title={t('amenitiesCard.title')} description={t('amenitiesCard.description')}>
      <fieldset className={styles['amenities']}>
        <legend className="visually-hidden">{t('amenitiesCard.title')}</legend>
        <ul className="choices">
          {AMENITIES.map((amenity) => (
            <li key={amenity}>
              <label className="choice">
                <input
                  type="checkbox"
                  className="choice__input"
                  checked={form.values.amenities.includes(amenity)}
                  onChange={(event) => form.setAmenity(amenity, event.target.checked)}
                />
                {t(`amenitiesCard.amenities.${amenity}`)}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </SettingsCard>
  );
}
