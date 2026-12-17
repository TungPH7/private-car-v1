import { useId, useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { formatVndPerUsd, VND_PER_USD } from '@/features/exchange-rate/model/vnd-per-usd';
import { formatClockTime } from '@/lib/i18n/format-time';

import styles from './exchange-rate-form.module.css';
import { type UsdPreview, useExchangeRateForm } from './use-exchange-rate-form';

// The card "USD exchange rate" of the Exchange rate page (ADM-SET02.4): the field (.5), the USD preview (.6), the note
// (.7), the error of the field (.8) under it, and "Save" (.9). Below 761px the save status line (.2) shows next to
// "Save", as the top bar has no room for it; from 761px it is in the top bar. use-exchange-rate-form.ts holds the logic.
export function ExchangeRateForm() {
  const { t } = useTranslation('exchange-rate');
  const { t: tCommon } = useTranslation();
  const form = useExchangeRateForm();
  const titleId = useId();
  const fieldId = useId();
  const noteId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // Whether a pointer is pressed on Save: the field then loses focus to it before the click lands.
  const pressingSave = useRef(false);
  const bounds = {
    min: formatVndPerUsd(VND_PER_USD.min, form.locale),
    max: formatVndPerUsd(VND_PER_USD.max, form.locale),
  };

  function previewText(preview: UsdPreview | null): string {
    return preview
      ? t('preview.example', { vnd: preview.vnd, usd: preview.usd })
      : t('preview.none');
  }

  return (
    <section className={`card ${styles['card'] ?? ''}`} aria-labelledby={titleId}>
      <div className="card__head">
        <h2 id={titleId} className="card__title">
          {t('card.title')}
        </h2>
      </div>

      {form.isLoading ? <p role="status">{tCommon('state.loading')}</p> : null}

      {form.loadFailed ? (
        <div className={styles['loadError']}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {t('errors.loadFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={form.reload}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}

      {form.isReady ? (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!form.submit()) inputRef.current?.focus();
          }}
        >
          <div className="field">
            <label className="field__label" htmlFor={fieldId}>
              {/* The suffix is hidden from screen readers, so the label names the unit: "1 USD = dong". */}
              {t('field.label')} <span className="visually-hidden">{t('field.unit')}</span>
            </label>
            <div className={`field__control ${styles['control'] ?? ''}`}>
              <input
                ref={inputRef}
                id={fieldId}
                className="input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={form.text}
                aria-invalid={form.invalid || undefined}
                aria-describedby={form.invalid ? `${noteId} ${errorId}` : noteId}
                onChange={(event) => {
                  form.change(event.target.value);
                }}
                onBlur={() => {
                  form.settle(!pressingSave.current);
                  pressingSave.current = false;
                }}
              />
              <span className="field__suffix" aria-hidden="true">
                {t('field.suffix')}
              </span>
            </div>
            {form.invalid ? (
              <p id={errorId} className="field__error" role="alert">
                <Icon name="alertCircle" className="field__error-icon" />
                {t('errors.invalid', bounds)}
              </p>
            ) : null}
          </div>

          {/* The preview follows each key on screen; a screen reader hears it only once the field loses focus. */}
          <p className={styles['preview']} aria-hidden="true" data-testid="usd-preview">
            {previewText(form.preview)}
          </p>
          <p className="visually-hidden" aria-live="polite" data-testid="usd-preview-live">
            {previewText(form.spokenPreview)}
          </p>

          <p id={noteId} className={styles['note']}>
            <Icon name="info" className={styles['noteIcon'] ?? ''} />
            {t('note', bounds)}
          </p>

          <div className={styles['actions']}>
            {/* aria-disabled, not disabled: the button keeps its focus while there is nothing to save or it saves. */}
            <button
              onPointerDown={() => {
                pressingSave.current = true;
              }}
              onPointerUp={() => {
                pressingSave.current = false;
              }}
              type="submit"
              className="btn btn--primary"
              aria-disabled={form.canSave ? undefined : true}
            >
              {form.isSaving ? t('saving') : t('save')}
            </button>
            {/* Always in the page, so a screen reader reads the status the moment a save fills it. */}
            <p className={styles['status']} role="status">
              {form.savedAt ? (
                <>
                  <span className="status-dot" aria-hidden="true" />
                  {tCommon('shell.savedAt', {
                    time: formatClockTime(form.savedAt, form.locale),
                  })}
                </>
              ) : null}
            </p>
          </div>

          {form.saveErrorKey ? (
            <p className={`alert ${styles['saveError'] ?? ''}`} role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t(form.saveErrorKey)}
            </p>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
