import { type ReactNode, useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { SaveBar } from '@/components/form/save-bar';
import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';
import { RouteErrorSummary } from '@/features/routes/components/route-error-summary';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';

import { type AdminBrand } from '../api/brand';
import {
  BRAND_NAME_MAX,
  type BrandErrorCode,
  type BrandField,
  type BrandFieldError,
  nameLength,
} from '../model/brand-rules';
import styles from './brand-form.module.css';
import { BrandPreview } from './brand-preview';
import { useBrandForm, useBrandLoad } from './use-brand-form';

const NS = 'brand';
const SKELETON_ROWS = [1, 2, 3] as const;

const LABEL_OF = {
  brandName: 'form.name',
  email: 'form.email',
} as const satisfies Record<BrandField, string>;

// The Brand page under its title (ADM-SET04.2–.6), with what stands in the place of the form while the brand loads, or
// when it does not. use-brand-form.ts holds the logic.
export function BrandForm() {
  // The error summary speaks from the routes namespace. Loaded with the page: were it loaded by the first save that
  // fails its checks, the page would suspend there, and the summary would lose the focus.
  const { t } = useTranslation([NS, 'routes']);
  const load = useBrandLoad();

  if (load.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;
  if (load.saved) return <LoadedForm brand={load.saved} />;

  return (
    <>
      {load.isLoading ? (
        <div className="card" aria-busy="true" aria-label={t('loading')}>
          {SKELETON_ROWS.map((row) => (
            <span key={row} className="skeleton skeleton--row" />
          ))}
        </div>
      ) : null}
      {load.loadFailed ? (
        <div className={`card ${styles['loadError'] ?? ''}`}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {t('errors.loadFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={load.retry}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}
    </>
  );
}

function LoadedForm({ brand }: { brand: AdminBrand }) {
  const { t } = useTranslation(NS);
  const form = useBrandForm(brand);
  const titleId = useId();

  const messageOf = (error: BrandErrorCode) => t(`fieldErrors.${error}`, { max: BRAND_NAME_MAX });
  const lineOf = ({ field, error }: BrandFieldError) =>
    field === null
      ? messageOf(error)
      : t('summary.field', { field: t(LABEL_OF[field]), message: messageOf(error) });
  const partsOf = (field: BrandField) => {
    const error = form.errorAt(field);
    return {
      id: form.idOf(field),
      label: t(LABEL_OF[field]),
      value: form.values[field],
      error: error === undefined ? undefined : messageOf(error),
      onChange: (text: string) => form.setText(field, text),
    };
  };

  return (
    <>
      <form noValidate onSubmit={form.submit}>
        {form.errors.length > 0 ? (
          <div className={styles['summary']}>
            <RouteErrorSummary
              errors={form.errors}
              summaryRef={form.summaryRef}
              lineOf={lineOf}
              idOf={form.idOf}
              onGo={form.goToField}
            />
          </div>
        ) : null}

        <div className={styles['columns']}>
          <section className="card" aria-labelledby={titleId}>
            <div className="card__head">
              <h2 id={titleId} className="card__title">
                {t('form.title')}
              </h2>
            </div>
            <div className={styles['fields']}>
              <BrandTextField
                {...partsOf('brandName')}
                hint={t('form.nameHint')}
                count={nameLength(form.values.brandName)}
              />
              <BrandTextField {...partsOf('email')} hint={t('form.emailHint')} inputMode="email" />
              {/* ADM-SET04.4: a note, not an error, so it is no role="alert". */}
              <p className={styles['note']}>
                <Icon name="info" className={styles['noteIcon'] ?? ''} />
                <span>{t('form.renameNote')}</span>
              </p>
            </div>
          </section>
          <BrandPreview brandName={form.previewName} />
        </div>

        <SaveBar
          unsaved={form.unsaved}
          savedAt={form.savedAt}
          saving={form.isSaving}
          error={form.saveErrorKey ? t(form.saveErrorKey) : null}
          onDiscard={form.discard}
        />
      </form>
      <ConfirmDialog {...form.guard} />
    </>
  );
}

interface BrandTextFieldProps {
  /** The id of the field; its counter, hint and error are `<id>-counter`, `<id>-hint` and `<id>-error`. */
  id: string;
  label: string;
  hint: string;
  value: string;
  error: string | undefined;
  /** The characters of the name, for the counter "15 / 60" (ADM-SET04.2). */
  count?: number;
  inputMode?: 'email';
  onChange: (text: string) => void;
}

/** ADM-SET04.2, .3: a field of the brand. Not type="email": the browser would rewrite what the admin types there. */
function BrandTextField({
  id,
  label,
  hint,
  value,
  error,
  count,
  inputMode,
  onChange,
}: BrandTextFieldProps) {
  const labelElement: ReactNode = (
    <label className="field__label" htmlFor={id}>
      {label}
    </label>
  );
  return (
    <div className="field">
      {count === undefined ? (
        labelElement
      ) : (
        <div className="field__head">
          {labelElement}
          <NameCounter id={`${id}-counter`} label={label} count={count} />
        </div>
      )}
      <input
        id={id}
        className="input"
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        autoCapitalize={inputMode === 'email' ? 'none' : undefined}
        spellCheck={false}
        value={value}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={describedBy(
          count !== undefined && `${id}-counter`,
          `${id}-hint`,
          error !== undefined && `${id}-error`,
        )}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-hint`} className="field__hint">
        {hint}
      </p>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function NameCounter({ id, label, count }: { id: string; label: string; count: number }) {
  const { t } = useTranslation(NS);
  const over = count > BRAND_NAME_MAX;
  return (
    <>
      <span id={id} className={`field__counter ${over ? 'field__counter--over' : ''}`.trim()}>
        {t('form.counter', { count, max: BRAND_NAME_MAX })}
        {over ? ` · ${t('form.tooLong')}` : null}
      </span>
      {/* Read once the name goes over the limit, not at every character. */}
      <span className="visually-hidden" role="status">
        {over ? t('form.counterOver', { field: label, max: BRAND_NAME_MAX }) : null}
      </span>
    </>
  );
}
