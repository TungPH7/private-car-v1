import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { type ContentLocale } from '@/config/content-locales';
import { FieldError } from '@/features/routes/components/route-field-parts';
import routeStyles from '@/features/routes/components/route-form.module.css';
import { TranslationFields } from '@/features/routes/components/translation-fields';
import { describedBy } from '@/features/routes/components/use-route-field-text';
import { ITINERARY_KIND } from '@/features/tours/api/tours';
import { TOUR_LIMITS, type TourField } from '@/features/tours/model/tour-form-schema';

import styles from './tour-form.module.css';
import { useTourFieldText } from './use-tour-field-text';
import { type TourFormModel } from './use-tour-form';

interface TourTranslationPanelProps {
  form: TourFormModel;
  locale: ContentLocale;
}

// The fields of one language of a tour, in the panel of its tab: those a route has too (ADM-TRIP02.16–.23), then the text
// of each free text line of the itinerary, in the order of the itinerary and named by its number and its time (.24).
export function TourTranslationPanel({ form, locale }: TourTranslationPanelProps) {
  const { t } = useTranslation('tours');
  const text = useTourFieldText(form.values.itinerary, form.image.error);
  const textsId = useId();

  function errorText(field: TourField) {
    const error = form.errorOf(field);
    return error ? text.messageOf({ field, locale, error }) : undefined;
  }

  const textLines = form.values.itinerary.flatMap((row, index) =>
    row.kind === ITINERARY_KIND.text ? [{ row, index }] : [],
  );

  return (
    <>
      <TranslationFields
        locale={locale}
        values={form.values.translations[locale]}
        slugPath="/day-trips/"
        slugRedirects={form.slugRedirects(locale)}
        placeholders={{
          name: t('form.namePlaceholder'),
          included: t('form.includedPlaceholder'),
          excluded: t('form.excludedPlaceholder'),
        }}
        idOf={form.idOf}
        labelOf={text.partLabel}
        errorOf={errorText}
        onStatus={(status) => form.setStatus(locale, status)}
        onText={(part, value) => form.setText(locale, part, value)}
      />

      <div className={styles['texts']} role="group" aria-labelledby={textsId}>
        <span id={textsId} className="field__label">
          {t('itinerary.texts')}
        </span>
        {textLines.length === 0 ? (
          <p className={routeStyles['muted']}>{t('itinerary.textsEmpty')}</p>
        ) : null}
        {textLines.map(({ row, index }) => {
          const field = `itinerary[${index}].texts.${locale}` as const;
          const id = form.idOf(field);
          const error = errorText(field);
          return (
            <div key={row.key} className="field">
              <label className="field__label" htmlFor={id}>
                {text.labelOf(field)}
              </label>
              <input
                id={id}
                className="input"
                type="text"
                maxLength={TOUR_LIMITS.itemText}
                value={row.texts[locale]}
                aria-invalid={error !== undefined || undefined}
                aria-describedby={describedBy(error !== undefined && `${id}-error`)}
                onChange={(event) => form.setItemText(index, locale, event.target.value)}
              />
              <FieldError id={`${id}-error`} message={error} />
            </div>
          );
        })}
      </div>
    </>
  );
}
