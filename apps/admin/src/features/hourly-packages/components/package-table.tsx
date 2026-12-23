import { type ReactNode, useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { Icon } from '@/components/icon/icon';
import { paths } from '@/config/paths';
import { RouteErrorSummary } from '@/features/routes/components/route-error-summary';
import routeStyles from '@/features/routes/components/route-form.module.css';
import { describedBy } from '@/features/routes/components/use-route-field-text';
import { formatClockTime } from '@/lib/i18n/format-time';

import { type HourlyPackageSet } from '../api/hourly-packages';
import { PACKAGE_LIMITS } from '../model/package-form-rules';
import { PackageFields } from './package-fields';
import styles from './package-table.module.css';
import { SAVE_ERROR, usePackageForm } from './use-package-form';
import { usePackageLoad } from './use-package-load';
import { usePackageText } from './use-package-text';

const NS = 'hourly-packages';
const SKELETON_BLOCKS = [1, 2] as const;

// The packages of the Hourly car hire page (ADM-TRIP03.4–.15): the card while they load or when they do not, then the
// form of all of them. use-package-load.ts and use-package-form.ts hold the logic.
export function PackageTable() {
  // The error summary speaks from the routes namespace. Loaded with the page: were it loaded by the first save that
  // fails its checks, the page would suspend there, and the summary would lose the focus.
  const { t } = useTranslation([NS, 'routes']);
  const load = usePackageLoad();
  const titleId = useId();

  if (load.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;
  if (load.saved) return <PackageForm saved={load.saved} />;

  return (
    <section className="card" aria-labelledby={titleId}>
      <CardHead titleId={titleId} />
      {load.isLoading ? (
        <div aria-busy="true" aria-label={t('list.loading')}>
          {SKELETON_BLOCKS.map((block) => (
            <span key={block} className={`skeleton ${styles['skeleton'] ?? ''}`} />
          ))}
        </div>
      ) : null}
      {load.loadFailed ? (
        <div className={routeStyles['saveError']}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {t('errors.loadFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={load.retry}>
            {t('errors.retry')}
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** ADM-TRIP03.5: "Các gói" and what its order means. */
function CardHead({ titleId }: { titleId: string }) {
  const { t } = useTranslation(NS);
  return (
    <div className="card__head">
      <div>
        <h2 id={titleId} className="card__title">
          {t('list.title')}
        </h2>
        <p className="card__desc">{t('list.hint')}</p>
      </div>
    </div>
  );
}

function PackageForm({ saved }: { saved: HourlyPackageSet }) {
  const { t } = useTranslation(NS);
  const form = usePackageForm(saved);
  const text = usePackageText();
  const titleId = useId();
  const { packages } = form;
  const moved = form.movedTo === null ? undefined : packages[form.movedTo];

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

      <section className="card" aria-labelledby={titleId}>
        {packages.length === 0 ? (
          // ADM-TRIP03.15 in place of the list.
          <div className={styles['empty']}>
            <Icon name="clock" className={styles['emptyIcon'] ?? ''} />
            <h2 id={titleId} className="card__title">
              {t('empty.title')}
            </h2>
            <p className="card__desc">{t('empty.description')}</p>
            <AddButton form={form} className="btn btn--primary" />
          </div>
        ) : (
          <>
            <CardHead titleId={titleId} />
            <ol className={styles['packages']} aria-labelledby={titleId}>
              {packages.map((one, index) => (
                <PackageFields key={one.key} form={form} one={one} index={index} />
              ))}
            </ol>
            <div className={routeStyles['addStop']}>
              <AddButton form={form} className="btn">
                {form.isFull ? (
                  <p id={`${form.idOf('add')}-full`} className="field__hint">
                    {t('list.full', { max: PACKAGE_LIMITS.packages })}
                  </p>
                ) : null}
              </AddButton>
            </div>
          </>
        )}

        {/* Always in the page, so a screen reader reads where a package went the moment it moves (ADM-TRIP03.11). */}
        <p className="visually-hidden" role="status">
          {moved && form.movedTo !== null
            ? t('package.position', {
                name: text.nameOf(moved, form.movedTo),
                position: form.movedTo + 1,
                count: packages.length,
              })
            : null}
        </p>
      </section>

      <div className={routeStyles['actions']}>
        {/* aria-disabled, not disabled: the button keeps its focus while it saves. */}
        <button
          type="submit"
          className={`btn btn--primary ${routeStyles['save'] ?? ''}`}
          aria-disabled={form.isSaving ? true : undefined}
        >
          {form.isSaving ? t('save.saving') : t('save.submit')}
        </button>

        {form.saveErrorKey ? (
          <div className={routeStyles['saveError']}>
            <p className="alert" role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t(form.saveErrorKey)}
            </p>
            {form.saveErrorKey === SAVE_ERROR.conflict ? (
              <button type="button" className="btn btn--sm" onClick={() => void form.reload()}>
                {t('errors.reload')}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* The save status line of ADM-TRIP03.2 below 761px; the top bar shows it from 761px. */}
        <p className={routeStyles['status']} role="status">
          {form.savedAt ? (
            <>
              <span className="status-dot" aria-hidden="true" />
              {t('shell.savedAt', {
                ns: 'common',
                time: formatClockTime(form.savedAt, form.locale),
              })}
            </>
          ) : null}
        </p>
      </div>
    </form>
  );
}

interface AddButtonProps {
  form: ReturnType<typeof usePackageForm>;
  className: string;
  /** What stands beside the button: why it is off. */
  children?: ReactNode;
}

/** "Thêm gói" (ADM-TRIP03.5, .15): aria-disabled at 30 packages, not disabled, so it keeps its focus on the last one. */
function AddButton({ form, className, children }: AddButtonProps) {
  const { t } = useTranslation(NS);
  const id = form.idOf('add');
  return (
    <>
      <button
        id={id}
        type="button"
        className={className}
        aria-disabled={form.isFull ? true : undefined}
        aria-describedby={describedBy(form.isFull && `${id}-full`)}
        onClick={form.add}
      >
        <Icon name="plus" className="btn__icon" />
        {t('list.add')}
      </button>
      {children}
    </>
  );
}
