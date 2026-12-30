import { type KeyboardEvent } from 'react';

import { useTranslation } from 'react-i18next';

import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import {
  CONTENT_LOCALE_NAMES,
  CONTENT_LOCALES,
  type ContentLocale,
  isContentLocale,
} from '@/config/content-locales';
import { SettingsCard } from '@/features/contact-settings/components/settings-card';
import { lengthOf } from '@/features/info-pages/model/info-page-rules';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';

import {
  DRIVER_LIMITS,
  DRIVER_TEXT_PARTS,
  type DriverField,
  type DriverTextPart,
  hasFullIntroduction,
} from '../model/driver-rules';
import styles from './driver-form.module.css';
import { type DriverFormModel } from './use-driver-form';

const NS = 'fleet';
const ROWS = { highlight: 2, introduction: 4 } as const satisfies Record<DriverTextPart, number>;

interface DriverIntroductionCardProps {
  form: DriverFormModel;
  /** The id of a field and what is wrong with it. */
  partsOf: (field: DriverField) => { id: string; error: string | undefined };
}

// ADM-FLT04.8–.10: a tab per language, ticked with both its texts, each with its highlight and its introduction. The web
// shows the English text in place of one that is empty.
export function DriverIntroductionCard({ form, partsOf }: DriverIntroductionCardProps) {
  const { t } = useTranslation(NS);

  const tabs: LanguageTab[] = CONTENT_LOCALES.map((locale) => {
    const status = hasFullIntroduction(form.values.translations[locale])
      ? 'complete'
      : 'incomplete';
    return {
      value: locale,
      code: locale.toUpperCase(),
      name: CONTENT_LOCALE_NAMES[locale],
      status,
      statusLabel: t(`driverForm.tabStatus.${status}`),
      invalid: form.localeHasErrors(locale),
    };
  });

  return (
    <SettingsCard
      title={t('driverForm.introduction')}
      description={t('driverForm.introductionDescription')}
    >
      <LanguageTabs
        label={t('driverForm.introductionByLanguage')}
        tabs={tabs}
        selected={form.tab}
        onSelect={(value) => {
          if (isContentLocale(value)) form.selectTab(value);
        }}
        renderPanel={({ value }) =>
          isContentLocale(value)
            ? DRIVER_TEXT_PARTS.map((part) => (
                <DriverTextField
                  key={part}
                  form={form}
                  locale={value}
                  part={part}
                  {...partsOf(`translations.${value}.${part}`)}
                />
              ))
            : null
        }
      />
    </SettingsCard>
  );
}

interface DriverTextFieldProps {
  form: DriverFormModel;
  locale: ContentLocale;
  part: DriverTextPart;
  id: string;
  error: string | undefined;
}

/** The highlight is one line that wraps, so Enter adds none; one that ends a syllable of an input method still does. */
function holdEnter(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault();
}

/** A text of a language, with the characters it has against the most it can have. */
function DriverTextField({ form, locale, part, id, error }: DriverTextFieldProps) {
  const { t } = useTranslation(NS);
  const label = t(`driverForm.parts.${part}`);
  const value = form.values.translations[locale][part];
  const count = lengthOf(value);
  const max = DRIVER_LIMITS[part];
  const over = count > max;

  return (
    <div className="field">
      <div className="field__head">
        <label className="field__label" htmlFor={id}>
          {label}
        </label>
        <span
          id={`${id}-counter`}
          className={`field__counter ${over ? 'field__counter--over' : ''}`.trim()}
        >
          {t('driverForm.counter', { count, max })}
          {over ? ` · ${t('driverForm.tooLong')}` : null}
        </span>
        {/* Read once the text goes over the limit, not at every character. */}
        <span className="visually-hidden" role="status">
          {over ? t('driverForm.counterOver', { field: label, max }) : null}
        </span>
      </div>
      <textarea
        id={id}
        className={`textarea ${styles[part] ?? ''}`}
        rows={ROWS[part]}
        value={value}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={describedBy(`${id}-counter`, error !== undefined && `${id}-error`)}
        onKeyDown={part === 'highlight' ? holdEnter : undefined}
        onChange={(event) => form.setText(locale, part, event.target.value)}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
