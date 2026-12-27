import { type ChangeEvent, useId, useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { ACCEPTED_IMAGE_TYPES } from '@/features/images/model/image-file-rules';

import styles from './image-upload.module.css';
import { type ImageUploadField, previewSrcOf } from './use-image-upload';
import { useImageText } from './use-image-text';

/**
 * The preview of a portrait, in a circle, of a photo in 16:10 (ADM-FLT04.2, ADM-FLT02.2 of PCAR-154), and of a whole
 * image, as tall as it is (the QR code of ADM-SET03.3 of PCAR-152).
 */
const FRAME_CLASSES = {
  round: 'upload upload--round',
  wide: 'upload upload--wide',
  whole: 'upload upload--whole',
} as const;

interface ImageUploadProps {
  upload: ImageUploadField;
  /** The name of the field, such as "Ảnh" of a place. */
  label: string;
  /** What the image is for, under the label. */
  description: string;
  /** What the preview says while there is no image. */
  emptyText: string;
  /** The id of Choose image, which the error summary of a form links to. */
  buttonId?: string;
  /** The frame of the preview; 160 × 120 without one. */
  frame?: keyof typeof FRAME_CLASSES | undefined;
  /** The line of limits, when the one of a photo does not fit. */
  hint?: string;
  /** The name of Remove image, such as "Gỡ". */
  removeLabel?: string;
}

// An image field of the design system (.upload of docs/design-system/admin.md; ADM-ROUT02.14, ADM-ROUT04.8): the
// preview, 160 × 120 unless `frame` says otherwise, Choose image (Change image once there is one) and Remove image, the
// line of limits always under them, what an upload in progress or a refused image says, and the native file picker
// hidden behind the button.
// use-image-upload.ts holds the logic, so the cover of a route reuses both.
export function ImageUpload({
  upload,
  label,
  description,
  emptyText,
  buttonId,
  frame,
  hint,
  removeLabel,
}: ImageUploadProps) {
  const { t } = useTranslation();
  const text = useImageText();
  const labelId = useId();
  const descriptionId = useId();
  const hintId = useId();
  const errorId = useId();
  const ownButtonId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const { state, error } = upload;
  const src = previewSrcOf(state);
  const hasImage = state.kind !== 'empty';

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Empty again, so choosing the same file after it was refused still fires a change.
    event.target.value = '';
    if (file) upload.choose(file);
  }

  function onRemove() {
    upload.remove();
    // Remove image leaves the page: the focus goes back to Choose image.
    chooseRef.current?.focus();
  }

  return (
    <div
      className={styles['field']}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
    >
      <span id={labelId} className="field__label">
        {label}
      </span>
      <p id={descriptionId} className="field__hint">
        {description}
      </p>
      <div className={frame === undefined ? 'upload' : FRAME_CLASSES[frame]}>
        <div className="upload__preview">
          {src === null ? (
            <span className="upload__empty">
              <Icon name="image" className="upload__empty-icon" />
              {emptyText}
            </span>
          ) : (
            <img className="upload__image" src={src} alt={t('imageUpload.previewAlt')} />
          )}
        </div>
        <div className="upload__body">
          <div className="upload__actions">
            <button
              ref={chooseRef}
              id={buttonId ?? ownButtonId}
              type="button"
              className="btn"
              aria-describedby={error === null ? hintId : `${hintId} ${errorId}`}
              onClick={() => inputRef.current?.click()}
            >
              {t(src === null ? 'imageUpload.choose' : 'imageUpload.change')}
            </button>
            {hasImage ? (
              <button type="button" className="btn btn--flat" onClick={onRemove}>
                {removeLabel ?? t('imageUpload.remove')}
              </button>
            ) : null}
          </div>
          <p id={hintId} className="upload__hint">
            {hint ?? text.hint}
          </p>
          <p className="upload__hint" role="status">
            {state.kind === 'uploading' ? t('imageUpload.uploading') : null}
          </p>
          {error === null ? null : (
            <p id={errorId} className="field__error" role="alert">
              <Icon name="alertCircle" className="field__error-icon" />
              {text.errorOf(error)}
            </p>
          )}
        </div>
      </div>
      {/* The native picker, reached through Choose image: the button carries the name, the limits and the error. */}
      <input
        ref={inputRef}
        type="file"
        className="visually-hidden"
        accept={ACCEPTED_IMAGE_TYPES}
        tabIndex={-1}
        aria-hidden="true"
        data-testid="image-upload-input"
        onChange={onChange}
      />
    </div>
  );
}
