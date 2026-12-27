import { useTranslation } from 'react-i18next';

import { Icon, type IconName } from '@/components/icon/icon';
import { type ContentLocale } from '@/config/content-locales';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';

import { MARKDOWN_FORMATS, type MarkdownFormat } from '../model/markdown-format';
import styles from './markdown-field.module.css';
import { MarkdownPreview } from './markdown-preview';
import { MARKDOWN_MODE, type MarkdownMode, useMarkdownField } from './use-markdown-field';

const MODES = [MARKDOWN_MODE.write, MARKDOWN_MODE.preview] as const;

/** What a button of the toolbar shows: letters for the headings and bold, an icon for the lists and the link. */
const FACE: Record<MarkdownFormat, { text: string } | { icon: IconName }> = {
  heading: { text: 'H2' },
  subheading: { text: 'H3' },
  bold: { text: 'B' },
  bullets: { icon: 'list' },
  numbers: { icon: 'listOrdered' },
  link: { icon: 'link' },
};

interface MarkdownFieldProps {
  /** The id of the textarea; its hint is `<id>-hint` and its error `<id>-error`. */
  id: string;
  label: string;
  hint: string;
  /** The language of the text, which its links to the web open in. */
  locale: ContentLocale;
  value: string;
  mode: MarkdownMode;
  /** What is wrong with the text, in words, or undefined. */
  error: string | undefined;
  onMode: (mode: MarkdownMode) => void;
  onChange: (value: string) => void;
}

// ADM-INFO02.5: a text in the short Markdown, with its toolbar and "Soạn | Xem trước". The owner of the field holds the
// mode, so an error summary can go back to writing. The textarea stays in the page over the preview, hidden, so it keeps
// its scroll, its selection and what the browser can undo.
export function MarkdownField({
  id,
  label,
  hint,
  locale,
  value,
  mode,
  error,
  onMode,
  onChange,
}: MarkdownFieldProps) {
  const { t } = useTranslation('info-pages');
  const previews = mode === MARKDOWN_MODE.preview;
  const { areaRef, buttonRef, apply, current, setCurrent, onToolbarKeyDown } = useMarkdownField({
    linkText: t('markdown.linkText'),
    disabled: previews,
    onChange,
  });

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className={styles['editor']}>
        <div className={styles['bar']}>
          <div
            role="toolbar"
            aria-label={t('markdown.toolbar')}
            aria-controls={id}
            className={styles['tools']}
            onKeyDown={onToolbarKeyDown}
          >
            {MARKDOWN_FORMATS.map((format, index) => {
              const face = FACE[format];
              return (
                // aria-disabled, not disabled: the toolbar keeps its place in the order of Tab.
                <button
                  key={format}
                  ref={buttonRef(index)}
                  type="button"
                  className={styles['tool']}
                  aria-label={t(`markdown.${format}`)}
                  title={t(`markdown.${format}`)}
                  aria-disabled={previews || undefined}
                  tabIndex={index === current ? 0 : -1}
                  onFocus={() => setCurrent(index)}
                  onClick={() => apply(format)}
                >
                  {'icon' in face ? (
                    <Icon name={face.icon} className={styles['toolIcon'] ?? ''} />
                  ) : (
                    face.text
                  )}
                </button>
              );
            })}
          </div>
          <div
            role="group"
            aria-label={t('markdown.mode')}
            className={`seg ${styles['modes'] ?? ''}`}
          >
            {MODES.map((one) => (
              <button
                key={one}
                type="button"
                className="seg__option"
                aria-pressed={mode === one}
                onClick={() => onMode(one)}
              >
                {t(`markdown.${one}`)}
              </button>
            ))}
          </div>
        </div>
        <textarea
          ref={areaRef}
          id={id}
          className={`textarea ${styles['area'] ?? ''}`}
          hidden={previews}
          value={value}
          aria-invalid={error !== undefined || undefined}
          aria-describedby={describedBy(`${id}-hint`, error !== undefined && `${id}-error`)}
          onChange={(event) => onChange(event.target.value)}
        />
        {previews ? <MarkdownPreview markdown={value} locale={locale} /> : null}
      </div>
      <p id={`${id}-hint`} className="field__hint">
        {hint}
      </p>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
