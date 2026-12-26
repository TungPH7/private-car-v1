import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { useConfirmDialog } from './use-confirm-dialog';

interface ConfirmDialogProps {
  /** The owner opens and closes the dialog. */
  open: boolean;
  /** The question, such as `Xóa "Đèo Hải Vân"?`; the accessible name of the dialog. */
  title: string;
  /** What follows from the answer, such as "Không hoàn tác được."; the accessible description of the dialog. */
  description: string;
  /** The label of the step itself, such as "Xóa". */
  confirmLabel: string;
  /** The label of the button that does no harm, when "Hủy" would not be clear, such as "Ở lại". */
  cancelLabel?: string;
  /** The step is running: the confirm button stays focusable but does nothing, so it cannot run twice. */
  pending?: boolean;
  onConfirm: () => void;
  /** Cancel, Esc, or the browser closing the dialog. */
  onCancel: () => void;
}

// The confirmation of a step that cannot be undone, such as "Xóa địa điểm" (ADM-ROUT04.17): a native <dialog> opened
// with showModal() over the dimmed page, as an alert dialog named by its question. Cancel has the focus when it opens;
// the step is a .btn--danger. Focus, Tab, Esc and the return of the focus: useConfirmDialog.
// Render it outside a .card: `.card > *` is position: relative, which pins a modal dialog to the top of the document.
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const descriptionId = useId();
  const { dialogRef, initialFocusRef } = useConfirmDialog(open, onCancel);

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <h2 id={titleId} className="dialog__title">
        {title}
      </h2>
      <p id={descriptionId} className="dialog__desc">
        {description}
      </p>
      <div className="dialog__actions">
        <button ref={initialFocusRef} type="button" className="btn" onClick={onCancel}>
          {cancelLabel ?? t('confirmDialog.cancel')}
        </button>
        <button
          type="button"
          className="btn btn--danger"
          aria-disabled={pending || undefined}
          onClick={pending ? undefined : onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
