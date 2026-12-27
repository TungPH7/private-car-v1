import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { useConfirmDialog } from '@/components/feedback/use-confirm-dialog';
import { type LanguageTab, LanguageTabs } from '@/components/form/language-tabs';
import { TextField } from '@/components/form/text-field';
import { Icon } from '@/components/icon/icon';
import {
  CONTENT_LOCALE_NAMES,
  CONTENT_LOCALES,
  type ContentLocale,
  isContentLocale,
} from '@/config/content-locales';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';

import { FAQ_GROUPS } from '../api/faq';
import {
  completeLocales,
  FAQ_ERROR,
  FAQ_LIMITS,
  type FaqErrorCode,
  type FaqField,
  GROUP_FIELD,
} from '../model/faq-rules';
import styles from './faq-dialog.module.css';
import { type FaqDialogModel, type FaqDialogProps, useFaqDialog } from './use-faq-dialog';

const NS = 'faq';
const ANSWER_ROWS = 4;

/** The limit a message of an error names, such as the 200 characters of a question. */
const LIMIT_OF: Partial<Record<FaqErrorCode, number>> = {
  [FAQ_ERROR.questionTooLong]: FAQ_LIMITS.question,
  [FAQ_ERROR.answerTooLong]: FAQ_LIMITS.answer,
};

/** What is wrong with a field, in the language of the admin, or undefined. */
function useErrorText(form: FaqDialogModel) {
  const { t } = useTranslation(NS);
  return (field: FaqField): string | undefined => {
    const error = form.errorAt(field);
    return error && t(`fieldErrors.${error}`, { max: LIMIT_OF[error] ?? 0 });
  };
}

// ADM-INFO03.5: the dialog that adds or edits a question, a native modal <dialog> with the focus on its group, and over
// it the questions before unsaved text is lost and before the question is deleted (ADM-INFO03.6). use-faq-dialog.ts holds
// the logic. Render it outside a .card, as a ConfirmDialog.
export function FaqDialog(props: FaqDialogProps) {
  const { open, item } = props;
  const { t } = useTranslation(NS);
  const titleId = useId();
  const visibleId = useId();
  const form = useFaqDialog(props);
  const errorText = useErrorText(form);
  const { dialogRef, initialFocusRef } = useConfirmDialog<HTMLSelectElement>(
    open,
    form.requestClose,
  );

  const groupId = form.idOf(GROUP_FIELD);
  const groupError = errorText(GROUP_FIELD);
  const complete = completeLocales(form.values.translations);
  const tabs: LanguageTab[] = CONTENT_LOCALES.map((locale) => {
    const status = complete.includes(locale) ? 'complete' : 'incomplete';
    return {
      value: locale,
      code: locale.toUpperCase(),
      name: CONTENT_LOCALE_NAMES[locale],
      status,
      statusLabel: t(`dialog.tabStatus.${status}`),
      invalid: form.localeHasErrors(locale),
    };
  });

  return (
    <>
      <dialog
        ref={dialogRef}
        className="dialog dialog--form"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <form noValidate onSubmit={form.submit}>
          <div className="dialog__head">
            <h2 id={titleId} className="dialog__title">
              {t(item ? 'dialog.edit' : 'dialog.add')}
            </h2>
            <button
              type="button"
              className="icon-btn icon-btn--flat"
              aria-label={t('dialog.close')}
              onClick={form.requestClose}
            >
              <Icon name="x" className="icon-btn__icon" />
            </button>
          </div>

          <div className={styles['fields']}>
            <div className={styles['pair']}>
              <div className="field">
                <label className="field__label" htmlFor={groupId}>
                  {t('dialog.group')}
                </label>
                <select
                  ref={initialFocusRef}
                  id={groupId}
                  className="select"
                  value={form.values.group}
                  aria-invalid={groupError !== undefined || undefined}
                  aria-describedby={describedBy(groupError !== undefined && `${groupId}-error`)}
                  onChange={(event) => {
                    const group = FAQ_GROUPS.find((code) => code === event.target.value);
                    form.setGroup(group ?? '');
                  }}
                >
                  <option value="">{t('dialog.chooseGroup')}</option>
                  {FAQ_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {t(`groups.${group}`)}
                    </option>
                  ))}
                </select>
                <FieldError id={`${groupId}-error`} message={groupError} />
              </div>

              <div className="field">
                <span id={visibleId} className="field__label">
                  {t('dialog.visible')}
                </span>
                <span className={styles['visible']}>
                  <button
                    type="button"
                    role="switch"
                    className="switch"
                    aria-checked={form.values.isVisible}
                    aria-labelledby={visibleId}
                    onClick={form.toggleVisible}
                  >
                    <span className="switch__knob" />
                  </button>
                  <span aria-hidden="true">
                    {t(form.values.isVisible ? 'dialog.shown' : 'dialog.hidden')}
                  </span>
                </span>
              </div>
            </div>

            <LanguageTabs
              label={t('dialog.languages')}
              tabs={tabs}
              selected={form.tab}
              onSelect={(value) => {
                if (isContentLocale(value)) form.selectTab(value);
              }}
              renderPanel={({ value }) =>
                isContentLocale(value) ? <LanguageFields form={form} locale={value} /> : null
              }
            />

            {form.errorKey ? (
              <p className="alert" role="alert">
                <Icon name="alertCircle" className="alert__icon" />
                {t(form.errorKey, { max: FAQ_LIMITS.items })}
              </p>
            ) : null}
          </div>

          <div className="dialog__foot">
            {item ? (
              <button
                type="button"
                className="btn btn--sm btn--danger dialog__danger"
                aria-disabled={form.isSaving || undefined}
                onClick={form.askDelete}
              >
                <Icon name="trash" className="btn__icon" />
                {t('dialog.delete')}
              </button>
            ) : null}
            <button
              type="button"
              className="btn"
              aria-disabled={form.isSaving || undefined}
              onClick={form.requestClose}
            >
              {t('dialog.cancel')}
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              aria-disabled={form.isSaving || undefined}
            >
              <Icon name="check" className="btn__icon" />
              {t(form.isSaving ? 'dialog.saving' : 'dialog.save')}
            </button>
          </div>
        </form>
      </dialog>

      {/* Beside the dialog, not in it: a key pressed in one of these must not reach the dialog under it. */}
      <ConfirmDialog
        {...form.discardQuestion}
        title={t('discard.title')}
        description={t('discard.description')}
        confirmLabel={t('discard.leave')}
        cancelLabel={t('discard.stay')}
      />
      <ConfirmDialog
        {...form.deleteQuestion}
        title={t('delete.title')}
        description={t('delete.description')}
        confirmLabel={t('delete.confirm')}
      />
    </>
  );
}

/** The question and the answer in one language. */
function LanguageFields({ form, locale }: { form: FaqDialogModel; locale: ContentLocale }) {
  const { t } = useTranslation(NS);
  const errorText = useErrorText(form);
  const question = `translations.${locale}.question` as const;
  const answer = `translations.${locale}.answer` as const;
  const answerId = form.idOf(answer);
  const answerError = errorText(answer);

  return (
    <>
      <TextField
        id={form.idOf(question)}
        label={t('dialog.question')}
        type="text"
        autoComplete="off"
        value={form.values.translations[locale].question}
        error={errorText(question)}
        onChange={(event) => form.setText(locale, 'question', event.target.value)}
      />
      <div className="field">
        <label className="field__label" htmlFor={answerId}>
          {t('dialog.answer')}
        </label>
        <textarea
          id={answerId}
          className={`textarea ${styles['answer'] ?? ''}`}
          rows={ANSWER_ROWS}
          value={form.values.translations[locale].answer}
          aria-invalid={answerError !== undefined || undefined}
          aria-describedby={describedBy(
            `${answerId}-hint`,
            answerError !== undefined && `${answerId}-error`,
          )}
          onChange={(event) => form.setText(locale, 'answer', event.target.value)}
        />
        <p id={`${answerId}-hint`} className="field__hint">
          {t('dialog.answerHint')}
        </p>
        <FieldError id={`${answerId}-error`} message={answerError} />
      </div>
    </>
  );
}
