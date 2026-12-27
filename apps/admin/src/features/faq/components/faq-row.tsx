import { Trans, useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { LanguageMarks } from '@/features/info-pages/components/language-marks';
import { MOVE, type Move } from '@/hooks/use-ordered-list';
import { useLocale } from '@/lib/i18n/use-locale';

import { type AdminFaqItem } from '../api/faq';
import { completeLocales } from '../model/faq-rules';
import styles from './faq-list.module.css';
import { useQuestionText } from './use-question-text';

interface FaqRowProps {
  item: AdminFaqItem;
  /** First, or last, in its group: it goes no further. */
  isFirst: boolean;
  isLast: boolean;
  /** The list is being saved, so no question opens. */
  locked: boolean;
  moveButtonId: (id: string, step: Move) => string;
  onMove: (id: string, step: Move) => void;
  onVisible: (id: string, isVisible: boolean) => void;
  onEdit: (item: AdminFaqItem) => void;
}

// ADM-INFO03.3: Up and Down, the question in the language of the admin over its group and the question in the other
// one, the languages that have a text, whether the web shows it, and Edit.
export function FaqRow({
  item,
  isFirst,
  isLast,
  locked,
  moveButtonId,
  onMove,
  onVisible,
  onEdit,
}: FaqRowProps) {
  const { t } = useTranslation('faq');
  const { locale } = useLocale();
  const { titleOf, otherOf } = useQuestionText();
  const title = titleOf(item);
  const other = otherOf(item);
  const group = t(`groups.${item.group}`);
  const question = title.text;

  return (
    <li className={`rows__item ${styles['row'] ?? ''}`}>
      <div className={styles['moves']}>
        <MoveButton
          id={moveButtonId(item.id, MOVE.up)}
          label={t('list.up', { question })}
          icon="arrowUp"
          disabled={isFirst}
          onMove={() => onMove(item.id, MOVE.up)}
        />
        <MoveButton
          id={moveButtonId(item.id, MOVE.down)}
          label={t('list.down', { question })}
          icon="arrowDown"
          disabled={isLast}
          onMove={() => onMove(item.id, MOVE.down)}
        />
      </div>
      <div className={`rows__text ${styles['text'] ?? ''}`}>
        <span className="rows__title" lang={title.locale === locale ? undefined : title.locale}>
          {question}
        </span>
        <span className="rows__meta">
          {other ? (
            <Trans
              t={t}
              i18nKey="list.groupAndQuestion"
              values={{ group, question: other.text }}
              components={{ question: <span lang={other.locale} /> }}
              // React escapes the text itself.
              tOptions={{ interpolation: { escapeValue: false } }}
            />
          ) : (
            group
          )}
        </span>
      </div>
      <span className={styles['languages']}>
        <LanguageMarks locales={completeLocales(item.translations)} />
      </span>
      <button
        type="button"
        role="switch"
        className={`switch ${styles['visible'] ?? ''}`}
        aria-checked={item.isVisible}
        aria-label={t('list.visible', { question })}
        onClick={() => onVisible(item.id, !item.isVisible)}
      >
        <span className="switch__knob" />
      </button>
      <button
        type="button"
        className={`icon-btn icon-btn--flat icon-btn--sm ${styles['small'] ?? ''} ${styles['edit'] ?? ''}`}
        aria-label={t('list.edit', { question })}
        aria-disabled={locked || undefined}
        onClick={() => onEdit(item)}
      >
        <Icon name="pencil" className="icon-btn__icon" />
      </button>
    </li>
  );
}

interface MoveButtonProps {
  id: string;
  label: string;
  icon: 'arrowUp' | 'arrowDown';
  disabled: boolean;
  onMove: () => void;
}

/** aria-disabled, not disabled, so the focus stays on the button of a question that just reached an end of its group. */
function MoveButton({ id, label, icon, disabled, onMove }: MoveButtonProps) {
  return (
    <button
      id={id}
      type="button"
      className={`icon-btn icon-btn--sm ${styles['small'] ?? ''}`}
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onMove}
    >
      <Icon name={icon} className="icon-btn__icon" />
    </button>
  );
}
