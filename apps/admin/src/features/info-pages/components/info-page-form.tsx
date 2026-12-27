import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import { SaveBar } from '@/components/form/save-bar';
import { TextField } from '@/components/form/text-field';
import {
  CONTENT_LOCALE_NAMES,
  CONTENT_LOCALES,
  type ContentLocale,
  isContentLocale,
} from '@/config/content-locales';
import { RouteErrorSummary } from '@/features/routes/components/route-error-summary';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';

import { type AdminInfoPage, type InfoPageCode } from '../api/info-pages';
import {
  hasFullText,
  IMAGE_FIELD,
  INFO_PAGE_LIMITS,
  type InfoPagePart,
  lengthOf,
} from '../model/info-page-rules';
import styles from './info-page-form.module.css';
import { ImageCard, LanguagesCard, UpdatedCard } from './info-page-side-cards';
import { MarkdownField } from './markdown-field';
import { type InfoPageFormModel, useInfoPageForm } from './use-info-page-form';
import { useInfoPageText } from './use-info-page-text';

const NS = 'info-pages';
const DESCRIPTION_ROWS = 3;

/** What a page has of its own: how the web cuts its text, an image, a date of update. */
const PAGE_KIND = {
  about: { bodyHint: 'form.bodyHint.about', hasImage: true, hasDate: false },
  'how-booking-works': {
    bodyHint: 'form.bodyHint.how-booking-works',
    hasImage: false,
    hasDate: false,
  },
  'cancellation-policy': { bodyHint: 'form.bodyHint.policy', hasImage: false, hasDate: true },
  'privacy-policy': { bodyHint: 'form.bodyHint.policy', hasImage: false, hasDate: true },
  terms: { bodyHint: 'form.bodyHint.policy', hasImage: false, hasDate: true },
} as const satisfies Record<InfoPageCode, unknown>;

// The form of an information page (ADM-INFO02.2–.9): the error summary, the card of the texts with a tab per language,
// the cards beside it, then the save bar. use-info-page-form.ts holds the logic.
export function InfoPageForm({ page }: { page: AdminInfoPage }) {
  const { t } = useTranslation(NS);
  const form = useInfoPageForm(page);
  const text = useInfoPageText(form.image.error);
  const contentId = useId();
  const kind = PAGE_KIND[page.page];

  const tabs: LanguageTab[] = CONTENT_LOCALES.map((locale) => {
    const status = hasFullText(form.values[locale]) ? 'complete' : 'incomplete';
    return {
      value: locale,
      code: locale.toUpperCase(),
      name: CONTENT_LOCALE_NAMES[locale],
      status,
      statusLabel: t(`form.tabStatus.${status}`),
      invalid: form.localeHasErrors(locale),
    };
  });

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
          <section className="card" aria-labelledby={contentId}>
            <div className="card__head">
              <div>
                <h2 id={contentId} className="card__title">
                  {t('form.content')}
                </h2>
                <p className="card__desc">{t('form.contentDescription')}</p>
              </div>
            </div>
            <LanguageTabs
              label={t('form.contentByLanguage')}
              tabs={tabs}
              selected={form.tab}
              onSelect={(value) => {
                if (isContentLocale(value)) form.selectTab(value);
              }}
              renderPanel={({ value }) =>
                isContentLocale(value) ? (
                  <LanguageFields form={form} text={text} locale={value} hint={t(kind.bodyHint)} />
                ) : null
              }
            />
          </section>

          <div className={styles['side']}>
            {kind.hasImage ? (
              <ImageCard upload={form.image} buttonId={form.idOf(IMAGE_FIELD)} />
            ) : null}
            <LanguagesCard saved={form.saved} />
            {kind.hasDate ? <UpdatedCard saved={form.saved} /> : null}
          </div>
        </div>

        <SaveBar
          unsaved={form.unsaved}
          unsavedLanguages={form.changed.map((locale) => locale.toUpperCase())}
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

interface LanguageFieldsProps {
  form: InfoPageFormModel;
  text: ReturnType<typeof useInfoPageText>;
  locale: ContentLocale;
  /** How the web cuts the text of this page. */
  hint: string;
}

/** ADM-INFO02.3–.5: the title, the description for Google and the text of one language. */
function LanguageFields({ form, text, locale, hint }: LanguageFieldsProps) {
  const { t } = useTranslation(NS);

  function partsOf(part: InfoPagePart) {
    const field = `translations.${locale}.${part}` as const;
    const error = form.errorAt(field);
    return {
      id: form.idOf(field),
      label: text.labelOf(part),
      value: form.values[locale][part],
      error: error ? text.messageOf(error) : undefined,
    };
  }

  const description = partsOf('seoDescription');
  const count = lengthOf(description.value);
  const max = INFO_PAGE_LIMITS.seoDescription;
  const over = count > max;

  return (
    <>
      <TextField
        {...partsOf('title')}
        type="text"
        autoComplete="off"
        onChange={(event) => form.setText(locale, 'title', event.target.value)}
      />

      <div className="field">
        <div className="field__head">
          <label className="field__label" htmlFor={description.id}>
            {description.label}
          </label>
          <span
            id={`${description.id}-counter`}
            className={`field__counter ${over ? 'field__counter--over' : ''}`.trim()}
          >
            {t('form.counter', { count, max })}
            {over ? ` · ${t('form.tooLong')}` : null}
          </span>
          {/* Read once the text goes over the limit, not at every character. */}
          <span className="visually-hidden" role="status">
            {over ? t('form.counterOver', { field: description.label, max }) : null}
          </span>
        </div>
        <textarea
          id={description.id}
          className={`textarea ${styles['description'] ?? ''}`}
          rows={DESCRIPTION_ROWS}
          value={description.value}
          aria-invalid={description.error !== undefined || undefined}
          aria-describedby={describedBy(
            `${description.id}-counter`,
            `${description.id}-hint`,
            description.error !== undefined && `${description.id}-error`,
          )}
          onChange={(event) => form.setText(locale, 'seoDescription', event.target.value)}
        />
        <p id={`${description.id}-hint`} className="field__hint">
          {t('form.descriptionHint')}
        </p>
        <FieldError id={`${description.id}-error`} message={description.error} />
      </div>

      <MarkdownField
        {...partsOf('body')}
        hint={hint}
        locale={locale}
        mode={form.mode}
        onMode={form.setMode}
        onChange={(value) => form.setText(locale, 'body', value)}
      />
    </>
  );
}
