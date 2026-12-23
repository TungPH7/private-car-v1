import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { type ContentLocale } from '@/config/content-locales';
import { TRANSLATION_STATUS, type TranslationStatus } from '@/features/routes/api/routes';
import {
  lengthOf,
  ROUTE_LIMITS,
  type RouteTranslationValues,
  SEO_GUIDE,
  type TranslationField,
  type TranslationPart,
} from '@/features/routes/model/route-form-schema';

import styles from './route-form.module.css';
import { FieldError } from './route-field-parts';
import { describedBy } from './use-route-field-text';

const NS = 'routes';
const STATUSES = [TRANSLATION_STATUS.draft, TRANSLATION_STATUS.published] as const;
const ROWS = { seoDescription: 3, intro: 6, included: 5, excluded: 5 } as const;

interface TranslationFieldsProps {
  locale: ContentLocale;
  values: RouteTranslationValues;
  /** The path of the page before its slug, as "/routes/", after the language. */
  slugPath: string;
  /** Whether the old URL of this language moves to the new one, once saved. */
  slugRedirects: boolean;
  /** What the empty name, and the empty lists of what the price includes or not, give as an example. */
  placeholders: { name: string; included: string; excluded: string };
  idOf: (field: TranslationField) => string;
  labelOf: (part: TranslationPart) => string;
  /** What is wrong with a field, in words, or undefined. */
  errorOf: (field: TranslationField) => string | undefined;
  onStatus: (status: TranslationStatus) => void;
  onText: (part: TranslationPart, text: string) => void;
}

// The fields of one language, in the panel of its tab, of a route (ADM-ROUT02.17–.24) or of a tour (ADM-TRIP02.16–.23):
// Draft or Published, the slug after the fixed "/<locale>/routes/", the name, the title and the meta description with
// their counters against the lengths of the SEO section of the SPEC, the introduction, and what the price includes or
// not, one item per line. The text lives in the form, so it stays when another tab opens.
export function TranslationFields({
  locale,
  values,
  slugPath,
  slugRedirects,
  placeholders,
  idOf,
  labelOf,
  errorOf,
  onStatus,
  onText,
}: TranslationFieldsProps) {
  const { t } = useTranslation(NS);
  const statusLabelId = useId();
  const statusHintId = useId();

  /** The parts of a text field of this language: its id, the ids of its hint and error, and the error itself. */
  function partsOf(part: TranslationPart) {
    const field = `translations.${locale}.${part}` as const;
    const id = idOf(field);
    return {
      id,
      label: labelOf(part),
      hintId: `${id}-hint`,
      errorId: `${id}-error`,
      error: errorOf(field),
    };
  }

  /** ADM-ROUT02.20, .21: "42/60" at the end of the label row; above the guide, bad and "Quá dài", but Save still saves. */
  function counter(part: 'seoTitle' | 'seoDescription', id: string, label: string) {
    const count = lengthOf(values[part]);
    const max = SEO_GUIDE[part][locale];
    const over = count > max;
    return (
      <>
        <span
          id={`${id}-counter`}
          className={`field__counter ${over ? 'field__counter--over' : ''}`.trim()}
        >
          {t('form.counter', { count, max })}
          {over ? ` · ${t('form.tooLong')}` : null}
        </span>
        {/* Read once the text goes over the guide, not at every character. */}
        <span className="visually-hidden" role="status">
          {over ? t('form.counterOver', { field: label, max }) : null}
        </span>
      </>
    );
  }

  const slug = partsOf('slug');
  const name = partsOf('name');
  const seoTitle = partsOf('seoTitle');
  const seoDescription = partsOf('seoDescription');

  function textArea(part: 'intro' | 'included' | 'excluded', hint: string, placeholder?: string) {
    const field = partsOf(part);
    return (
      <div className="field">
        <label className="field__label" htmlFor={field.id}>
          {field.label}
        </label>
        <textarea
          id={field.id}
          className="textarea"
          rows={ROWS[part]}
          maxLength={part === 'intro' ? ROUTE_LIMITS.intro : undefined}
          placeholder={placeholder}
          value={values[part]}
          aria-invalid={field.error !== undefined || undefined}
          aria-describedby={describedBy(field.hintId, field.error !== undefined && field.errorId)}
          onChange={(event) => onText(part, event.target.value)}
        />
        <p id={field.hintId} className="field__hint">
          {hint}
        </p>
        <FieldError id={field.errorId} message={field.error} />
      </div>
    );
  }

  return (
    <>
      <div className="field">
        <span id={statusLabelId} className="field__label">
          {t('form.status')}
        </span>
        <div
          className={`seg ${styles['statusSeg'] ?? ''}`}
          role="group"
          aria-labelledby={statusLabelId}
          aria-describedby={statusHintId}
        >
          {STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              className="seg__option"
              aria-pressed={values.status === status}
              onClick={() => onStatus(status)}
            >
              {t(`form.tabStatus.${status}`)}
            </button>
          ))}
        </div>
        <p id={statusHintId} className="field__hint">
          {t('form.statusHint')}
        </p>
      </div>

      <div className="field">
        <label className="field__label" htmlFor={slug.id}>
          {slug.label}
        </label>
        <div className={styles['slug']}>
          <span id={`${slug.id}-prefix`} className={styles['slugPrefix']}>
            /{locale}
            {slugPath}
          </span>
          <input
            id={slug.id}
            className="input"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={ROUTE_LIMITS.slug}
            value={values.slug}
            aria-invalid={slug.error !== undefined || undefined}
            aria-describedby={describedBy(
              `${slug.id}-prefix`,
              slug.hintId,
              slugRedirects && `${slug.id}-redirect`,
              slug.error !== undefined && slug.errorId,
            )}
            onChange={(event) => onText('slug', event.target.value)}
          />
        </div>
        <p id={slug.hintId} className="field__hint">
          {t('form.slugHint')}
        </p>
        {slugRedirects ? (
          <p id={`${slug.id}-redirect`} className="field__hint">
            {t('form.slugRedirect')}
          </p>
        ) : null}
        <FieldError id={slug.errorId} message={slug.error} />
      </div>

      <div className="field">
        <label className="field__label" htmlFor={name.id}>
          {name.label}
        </label>
        <input
          id={name.id}
          className="input"
          type="text"
          maxLength={ROUTE_LIMITS.name}
          placeholder={placeholders.name}
          value={values.name}
          aria-invalid={name.error !== undefined || undefined}
          aria-describedby={describedBy(name.error !== undefined && name.errorId)}
          onChange={(event) => onText('name', event.target.value)}
        />
        <FieldError id={name.errorId} message={name.error} />
      </div>

      <div className="field">
        <div className="field__head">
          <label className="field__label" htmlFor={seoTitle.id}>
            {seoTitle.label}
          </label>
          {counter('seoTitle', seoTitle.id, seoTitle.label)}
        </div>
        <input
          id={seoTitle.id}
          className="input"
          type="text"
          maxLength={ROUTE_LIMITS.seoTitle}
          value={values.seoTitle}
          aria-invalid={seoTitle.error !== undefined || undefined}
          aria-describedby={describedBy(
            `${seoTitle.id}-counter`,
            seoTitle.error !== undefined && seoTitle.errorId,
          )}
          onChange={(event) => onText('seoTitle', event.target.value)}
        />
        <FieldError id={seoTitle.errorId} message={seoTitle.error} />
      </div>

      <div className="field">
        <div className="field__head">
          <label className="field__label" htmlFor={seoDescription.id}>
            {seoDescription.label}
          </label>
          {counter('seoDescription', seoDescription.id, seoDescription.label)}
        </div>
        <textarea
          id={seoDescription.id}
          className="textarea"
          rows={ROWS.seoDescription}
          maxLength={ROUTE_LIMITS.seoDescription}
          value={values.seoDescription}
          aria-invalid={seoDescription.error !== undefined || undefined}
          aria-describedby={describedBy(
            `${seoDescription.id}-counter`,
            seoDescription.error !== undefined && seoDescription.errorId,
          )}
          onChange={(event) => onText('seoDescription', event.target.value)}
        />
        <FieldError id={seoDescription.errorId} message={seoDescription.error} />
      </div>

      {textArea('intro', t('form.introHint'))}
      {textArea('included', t('form.linesHint'), placeholders.included)}
      {textArea('excluded', t('form.linesHint'), placeholders.excluded)}
    </>
  );
}
