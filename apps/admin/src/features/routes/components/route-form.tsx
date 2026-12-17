import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import { Icon } from '@/components/icon/icon';
import { CONTENT_LOCALE_NAMES, CONTENT_LOCALES, isContentLocale } from '@/config/content-locales';
import { ImageUpload } from '@/features/images/components/image-upload';
import { type AdminRoute, TRANSLATION_STATUS } from '@/features/routes/api/routes';
import { COVER_IMAGE_FIELD } from '@/features/routes/model/route-form-schema';
import { formatClockTime } from '@/lib/i18n/format-time';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './route-form.module.css';
import { RouteErrorSummary } from './route-error-summary';
import { type PlaceOption } from './route-field-parts';
import { RouteGeneralCard } from './route-general-card';
import { RouteStops } from './route-stops';
import { RouteTranslationPanel } from './route-translation-panel';
import { useRouteFieldText } from './use-route-field-text';
import { SAVE_ERROR, useRouteForm } from './use-route-form';

const NS = 'routes';

interface RouteFormProps {
  /** The saved route, or null for the form of a new one. */
  route: AdminRoute | null;
  /** Every place, A to Z in the language of the admin, for the origin, the destination and the stops. */
  places: readonly PlaceOption[];
}

// The form of a route (ADM-ROUT02.5–.25), one form for the route and its 6 translations, saved at once: the error
// summary, the cards "Thông tin chung", "Ảnh bìa" and "Điểm dừng", the card "Nội dung theo ngôn ngữ" with a tab per
// language, then Save with what a failed save says, and the save status line below 761px. use-route-form.ts holds the
// logic.
export function RouteForm({ route, places }: RouteFormProps) {
  const { t } = useTranslation(NS);
  const { locale: adminLocale } = useLocale();
  const form = useRouteForm(route);
  const text = useRouteFieldText(form.image.error);
  const coverId = useId();
  const contentId = useId();

  const tabs: LanguageTab[] = CONTENT_LOCALES.map((locale) => {
    const { status } = form.values.translations[locale];
    return {
      value: locale,
      code: locale.toUpperCase(),
      name: CONTENT_LOCALE_NAMES[locale],
      status: status === TRANSLATION_STATUS.published ? 'complete' : 'incomplete',
      statusLabel: t(`form.tabStatus.${status}`),
      invalid: form.localeHasErrors(locale),
    };
  });

  return (
    <form className={styles['form']} noValidate onSubmit={form.submit}>
      {form.errors.length > 0 ? (
        <RouteErrorSummary
          errors={form.errors}
          summaryRef={form.summaryRef}
          lineOf={text.summaryOf}
          idOf={form.idOf}
          onGo={form.goToField}
        />
      ) : null}

      <RouteGeneralCard form={form} places={places} />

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

      <RouteStops form={form} places={places} />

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
              <RouteTranslationPanel form={form} locale={tab.value} />
            ) : null
          }
        />
      </section>

      <div className={styles['actions']}>
        {/* aria-disabled, not disabled: the button keeps its focus while it saves or the cover uploads. */}
        <button
          type="submit"
          className={`btn btn--primary ${styles['save'] ?? ''}`}
          aria-disabled={form.isSaveHeld ? true : undefined}
        >
          {form.isSaving ? t('form.saving') : t('form.save')}
        </button>

        {form.saveErrorKey ? (
          <div className={styles['saveError']}>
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

        {/* The save status line of ADM-SET01.10 below 761px; the top bar shows it from 761px. */}
        <p className={styles['status']} role="status">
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
