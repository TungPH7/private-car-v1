import { type MouseEvent, type ReactNode, useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { formatClockTime } from '@/lib/i18n/format-time';
import { useLocale } from '@/lib/i18n/use-locale';

interface SaveBarProps {
  /** Something in the form differs from what is saved. */
  unsaved: boolean;
  /** The codes of the languages that changed, such as "EN", for a form with a version per language. */
  unsavedLanguages?: readonly string[];
  /** The instant of the last save, ISO-8601, or null when it is not known. */
  savedAt: string | null;
  saving?: boolean;
  /** The save must wait for something else, such as the upload of an image. */
  held?: boolean;
  /** Why the last save failed, in the language of the admin. */
  error?: string | null;
  /** A button beside the error, when "Lưu" again does not help, such as "Tải lại" for a stale list. */
  errorAction?: ReactNode;
  /** Puts the saved version back in the form. */
  onDiscard: () => void;
}

// The bar that stays at the foot of the window while its form scrolls (ADM-INFO02.9 of PCAR-152): the state of the form,
// "Hủy thay đổi" while something changed, and "Lưu". The last child of a <form>: "Lưu" submits it. The buttons are
// aria-disabled, not disabled, so they keep the focus while the form saves.
export function SaveBar({
  unsaved,
  unsavedLanguages = [],
  savedAt,
  saving = false,
  held = false,
  error = null,
  errorAction = null,
  onDiscard,
}: SaveBarProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const saveRef = useRef<HTMLButtonElement>(null);
  const saveHeld = saving || held;

  const status = () => {
    if (!unsaved) {
      return savedAt ? t('saveBar.savedAt', { time: formatClockTime(savedAt, locale) }) : null;
    }
    if (unsavedLanguages.length === 0) return t('saveBar.unsaved');
    const languages = new Intl.ListFormat(locale, { type: 'unit' }).format(unsavedLanguages);
    return t('saveBar.unsavedIn', { languages });
  };
  const statusText = status();

  // This button goes away with the changes, so the focus moves on to the one that stays.
  const discard = () => {
    onDiscard();
    saveRef.current?.focus();
  };
  const holdSubmit = (event: MouseEvent) => {
    if (saveHeld) event.preventDefault();
  };

  return (
    <div className="save-bar glass">
      {error ? (
        <p className="alert save-bar__error" role="alert">
          <Icon name="alertCircle" className="alert__icon" />
          {error}
        </p>
      ) : null}
      {error ? errorAction : null}
      {/* Always in the page, so a screen reader reads the state the moment it changes. */}
      <p className="save-bar__status" role="status">
        {statusText ? (
          <>
            <span className="status-dot" aria-hidden="true" />
            <span>{statusText}</span>
          </>
        ) : null}
      </p>
      {unsaved ? (
        <button
          type="button"
          className="btn"
          aria-disabled={saving || undefined}
          onClick={saving ? undefined : discard}
        >
          {t('saveBar.discard')}
        </button>
      ) : null}
      <button
        ref={saveRef}
        type="submit"
        className="btn btn--primary"
        aria-disabled={saveHeld || undefined}
        onClick={holdSubmit}
      >
        <Icon name="check" className="btn__icon" />
        {saving ? t('saveBar.saving') : t('saveBar.save')}
      </button>
    </div>
  );
}
