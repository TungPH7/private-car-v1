import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { formatClockTime } from '@/lib/i18n/format-time';
import { useLocale } from '@/lib/i18n/use-locale';

import styles from './holiday-theme-picker.module.css';
import { ThemeCard } from './theme-card';
import { useHolidayThemePicker } from './use-holiday-theme-picker';

const RADIO_GROUP_NAME = 'holiday-theme';

// The card "Choose a theme" of the Holiday theme page (ADM-SET01.13): the theme cards (.14, .15) in a radio group,
// "Apply" (.16) and the note (.17). Below 761px the save status line (.10) takes the place of the note; from 761px it is
// in the top bar. use-holiday-theme-picker.ts holds the logic.
export function HolidayThemePicker() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const titleId = useId();
  const picker = useHolidayThemePicker();

  return (
    <section className={`card ${styles['card'] ?? ''}`} aria-labelledby={titleId}>
      <div className="card__head">
        <div>
          <h2 id={titleId} className="card__title">
            {t('holidayTheme.picker.title')}
          </h2>
          <p className="card__desc">{t('holidayTheme.picker.hint')}</p>
        </div>
      </div>

      {picker.isLoading ? <p role="status">{t('state.loading')}</p> : null}

      {picker.loadFailed ? (
        <div className={styles['loadError']}>
          <p className="alert" role="alert">
            <Icon name="alertCircle" className="alert__icon" />
            {t('holidayTheme.errors.loadFailed')}
          </p>
          <button type="button" className="btn btn--sm" onClick={picker.reload}>
            {t('holidayTheme.errors.retry')}
          </button>
        </div>
      ) : null}

      {picker.themes.length > 0 ? (
        <form
          className={picker.savedAt ? styles['saved'] : undefined}
          onSubmit={(event) => {
            event.preventDefault();
            picker.submit();
          }}
        >
          <div className={styles['grid']} role="radiogroup" aria-label={t('holidayTheme.title')}>
            {picker.themes.map((theme) => (
              <ThemeCard
                key={theme.code}
                code={theme.code}
                group={theme.group}
                name={RADIO_GROUP_NAME}
                current={theme.code === picker.inUse}
                checked={theme.code === picker.chosen}
                onChoose={picker.choose}
              />
            ))}
          </div>

          <div className={styles['actions']}>
            {/* aria-disabled, not disabled: the button keeps its focus while there is nothing to save or it saves. */}
            <button
              type="submit"
              className="btn btn--primary"
              aria-disabled={picker.canApply ? undefined : true}
            >
              <Icon name="check" className="btn__icon" />
              {picker.isSaving ? t('holidayTheme.applying') : t('holidayTheme.apply')}
            </button>
            <div className={styles['aside']}>
              <p className={styles['note']}>
                <Icon name="info" className={styles['noteIcon'] ?? ''} />
                {t('holidayTheme.note')}
              </p>
              {/* Always in the page, so a screen reader reads the status the moment a save fills it. */}
              <p className={styles['status']} role="status">
                {picker.savedAt ? (
                  <>
                    <span className="status-dot" aria-hidden="true" />
                    {t('shell.savedAt', { time: formatClockTime(picker.savedAt, locale) })}
                  </>
                ) : null}
              </p>
            </div>
          </div>

          {picker.saveErrorKey ? (
            <p className={`alert ${styles['saveError'] ?? ''}`} role="alert">
              <Icon name="alertCircle" className="alert__icon" />
              {t(picker.saveErrorKey)}
            </p>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
