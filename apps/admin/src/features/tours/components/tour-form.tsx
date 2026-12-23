import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import { Icon } from '@/components/icon/icon';
import { CONTENT_LOCALE_NAMES, CONTENT_LOCALES, isContentLocale } from '@/config/content-locales';
import { ImageUpload } from '@/features/images/components/image-upload';
import { TRANSLATION_STATUS } from '@/features/routes/api/routes';
import { RouteErrorSummary } from '@/features/routes/components/route-error-summary';
import { type PlaceOption } from '@/features/routes/components/route-field-parts';
import routeStyles from '@/features/routes/components/route-form.module.css';
import { COVER_IMAGE_FIELD } from '@/features/routes/model/route-form-schema';
import { type AdminTour } from '@/features/tours/api/tours';
import { formatClockTime } from '@/lib/i18n/format-time';
import { useLocale } from '@/lib/i18n/use-locale';

import { TourGeneralCard } from './tour-general-card';
import { TourItineraryEditor } from './tour-itinerary-editor';
import { TourTranslationPanel } from './tour-translation-panel';
import { useTourFieldText } from './use-tour-field-text';
import { SAVE_ERROR, useTourForm } from './use-tour-form';

interface TourFormProps {
  /** The saved tour, or null for the form of a new one. */
  tour: AdminTour | null;
  /** Every place, A to Z in the language of the admin, for the departure city and the itinerary. */
  places: readonly PlaceOption[];
}

// The form of a tour (ADM-TRIP02.5–.25), one form for the tour and its 6 translations, saved at once: the error summary,
// the cards "Thông tin chung", "Ảnh bìa" and "Lịch trình", the card "Nội dung theo ngôn ngữ" with a tab per language,
// then Save with what a failed save says, and the save status line below 761px. use-tour-form.ts holds the logic. It has
// the layout of the form of a route (ADM-ROUT02), and its parts.
export function TourForm({ tour, places }: TourFormProps) {
  const { t } = useTranslation('tours');
  const { t: tRoute } = useTranslation('routes');
  const { locale: adminLocale } = useLocale();
  const form = useTourForm(tour);
  const text = useTourFieldText(form.values.itinerary, form.image.error);
  const coverId = useId();
  const contentId = useId();

  const tabs: LanguageTab[] = CONTENT_LOCALES.map((locale) => {
    const { status } = form.values.translations[locale];
    return {
      value: locale,
      code: locale.toUpperCase(),
      name: CONTENT_LOCALE_NAMES[locale],
      status: status === TRANSLATION_STATUS.published ? 'complete' : 'incomplete',
      statusLabel: tRoute(`form.tabStatus.${status}`),
      invalid: form.localeHasErrors(locale),
    };
  });

  return (
    <form className={routeStyles['form']} noValidate onSubmit={form.submit}>
      {form.errors.length > 0 ? (
        <RouteErrorSummary
          errors={form.errors}
          summaryRef={form.summaryRef}
          lineOf={text.summaryOf}
          idOf={form.idOf}
          onGo={form.goToField}
        />
      ) : null}

      <TourGeneralCard form={form} places={places} />

      <section className="card" aria-labelledby={coverId}>
        <div className="card__head">
          <h2 id={coverId} className="card__title">
            {t('form.cover')}
          </h2>
        </div>
        <ImageUpload
          upload={form.image}
          label={t('form.coverField')}
          description={t('form.coverDescription')}
          emptyText={t('form.coverEmpty')}
          buttonId={form.idOf(COVER_IMAGE_FIELD)}
        />
      </section>

      <TourItineraryEditor form={form} places={places} />

      <section className="card" aria-labelledby={contentId}>
        <div className="card__head">
          <h2 id={contentId} className="card__title">
            {t('form.content')}
          </h2>
        </div>
        <LanguageTabs
          label={t('form.content')}
          tabs={tabs}
          selected={form.tab}
          onSelect={(value) => {
            if (isContentLocale(value)) form.selectTab(value);
          }}
          renderPanel={(tab) =>
            isContentLocale(tab.value) ? (
              <TourTranslationPanel form={form} locale={tab.value} />
            ) : null
          }
        />
      </section>

      <div className={routeStyles['actions']}>
        {/* aria-disabled, not disabled: the button keeps its focus while it saves or the cover uploads. */}
        <button
          type="submit"
          className={`btn btn--primary ${routeStyles['save'] ?? ''}`}
          aria-disabled={form.isSaveHeld ? true : undefined}
        >
          {form.isSaving ? t('form.saving') : t('form.save')}
        </button>

        {form.saveErrorKey ? (
          <div className={routeStyles['saveError']}>
            <p className="alert" role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t(form.saveErrorKey)}
            </p>
            {form.saveErrorKey === SAVE_ERROR.conflict ? (
              <button type="button" className="btn btn--sm" onClick={() => void form.reload()}>
                {t('saveErrors.reload')}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* The save status line of ADM-TRIP02.2 below 761px; the top bar shows it from 761px. */}
        <p className={routeStyles['status']} role="status">
          {form.savedAt ? (
            <>
              <span className="status-dot" aria-hidden="true" />
              {t('shell.savedAt', {
                ns: 'common',
                time: formatClockTime(form.savedAt, adminLocale),
              })}
            </>
          ) : null}
        </p>
      </div>
    </form>
  );
}
