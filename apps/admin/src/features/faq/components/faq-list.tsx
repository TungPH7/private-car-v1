import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { SaveBar } from '@/components/form/save-bar';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/shell/page-header';
import { paths } from '@/config/paths';
import { InfoPageTabs } from '@/features/info-pages/components/info-page-tabs';
import { formatClockTime } from '@/lib/i18n/format-time';
import { useLocale } from '@/lib/i18n/use-locale';

import { type AdminFaqItem, FAQ_GROUPS, type FaqGroup } from '../api/faq';
import { FAQ_LIMITS } from '../model/faq-rules';
import { FaqDialog } from './faq-dialog';
import styles from './faq-list.module.css';
import { FaqRow } from './faq-row';
import { LIST_ERROR, useFaqList } from './use-faq-list';
import { useQuestionText } from './use-question-text';

const NS = 'faq';
const SKELETON_ROWS = [1, 2, 3] as const;

// The FAQ page (ADM-INFO03): the title with "Thêm câu hỏi" (.1), the tabs of the Information pages, the groups that
// filter the list (.2), the questions (.3) and the save bar (.4), then the dialog of a question (.5, .6).
// use-faq-list.ts holds the logic.
export function FaqList() {
  const { t } = useTranslation(NS);
  const { t: tPages } = useTranslation('info-pages');
  const { locale } = useLocale();
  const { titleOf } = useQuestionText();
  const titleId = useId();
  const list = useFaqList();
  const { items, shown, dialog, titleRef } = list;

  if (list.forbidden) return <Navigate to={paths.accessDenied.getHref()} replace />;

  const add = () => list.openDialog(null);

  return (
    <>
      <PageHeader
        title={tPages('title')}
        description={tPages('description')}
        action={
          // aria-disabled, not disabled: a screen reader reaches it, and hears why it does nothing.
          <button
            type="button"
            className="btn btn--primary"
            aria-disabled={!list.canAdd || list.isSaving || undefined}
            onClick={list.canAdd ? add : undefined}
          >
            <Icon name="plus" className="btn__icon" />
            {list.isFull ? t('full', { max: FAQ_LIMITS.items }) : t('add')}
          </button>
        }
      />
      <InfoPageTabs faqCount={items?.length} />
      {items ? (
        <GroupFilter items={items} selected={list.filter} onSelect={list.setFilter} />
      ) : null}

      <form noValidate onSubmit={list.submit}>
        <section className="card" aria-labelledby={titleId} aria-busy={list.isLoading || undefined}>
          <div className="card__head">
            <div>
              {/* Takes the focus when the button that had it goes away with its question. */}
              <h2 id={titleId} ref={titleRef} className="card__title" tabIndex={-1}>
                {t('list.title')}
              </h2>
              <p className="card__desc">{t('list.description')}</p>
            </div>
          </div>

          {list.isLoading ? (
            <div role="img" aria-label={t('list.loading')}>
              {SKELETON_ROWS.map((row) => (
                <span key={row} className="skeleton skeleton--row" />
              ))}
            </div>
          ) : null}

          {list.loadFailed ? (
            <div className={styles['loadError']}>
              <p className="alert" role="alert">
                <Icon name="alertCircle" className="alert__icon" />
                {t('errors.listFailed')}
              </p>
              <button type="button" className="btn btn--sm" onClick={list.retry}>
                {t('errors.retry')}
              </button>
            </div>
          ) : null}

          {items && shown.length === 0 ? (
            <div className={styles['empty']}>
              <p>{t(items.length === 0 ? 'list.empty' : 'filter.empty')}</p>
              {list.canAdd ? (
                <button type="button" className="btn" onClick={add}>
                  <Icon name="plus" className="btn__icon" />
                  {t('add')}
                </button>
              ) : null}
            </div>
          ) : null}

          {shown.length > 0 ? (
            <ul className={`rows ${styles['rows'] ?? ''}`} aria-labelledby={titleId}>
              {shown.map((item, index) => (
                <FaqRow
                  key={item.id}
                  item={item}
                  isFirst={shown[index - 1]?.group !== item.group}
                  isLast={shown[index + 1]?.group !== item.group}
                  locked={list.isSaving}
                  moveButtonId={list.moveButtonId}
                  onMove={list.move}
                  onVisible={list.setVisible}
                  onEdit={list.openDialog}
                />
              ))}
            </ul>
          ) : null}

          {/* Always in the page, so a screen reader reads where a question went the moment it moves. */}
          <p className="visually-hidden" role="status">
            {list.moved
              ? t('list.moved', {
                  question: titleOf(list.moved.item).text,
                  position: list.moved.position,
                  count: list.moved.count,
                  group: t(`groups.${list.moved.item.group}`),
                })
              : null}
          </p>
        </section>

        {list.changed ? (
          <SaveBar
            unsaved
            savedAt={list.savedAt}
            saving={list.isSaving}
            error={list.saveErrorKey ? t(list.saveErrorKey) : null}
            errorAction={
              list.saveErrorKey === LIST_ERROR.stale ? (
                <button type="button" className="btn" onClick={list.reload}>
                  {t('errors.reload')}
                </button>
              ) : null
            }
            onDiscard={list.discard}
          />
        ) : null}
      </form>

      {/* The save status line of ADM-SET01.10 below 761px; the top bar shows it from 761px. */}
      <p className={styles['status']} role="status">
        {list.savedAt && !list.changed ? (
          <>
            <span className="status-dot" aria-hidden="true" />
            {t('shell.savedAt', { ns: 'common', time: formatClockTime(list.savedAt, locale) })}
          </>
        ) : null}
      </p>

      <FaqDialog
        // A dialog of its own each time it opens, so one question never takes what was typed in another.
        key={dialog.session}
        open={dialog.open}
        item={dialog.item}
        onClose={list.closeDialog}
        onSaved={list.onItemSaved}
        onDeleted={list.onItemDeleted}
        onUnsaved={list.setDialogUnsaved}
      />
      <ConfirmDialog {...list.guard} />
    </>
  );
}

interface GroupFilterProps {
  items: readonly AdminFaqItem[];
  /** The group in view, or null for all of them. */
  selected: FaqGroup | null;
  onSelect: (group: FaqGroup | null) => void;
}

/** ADM-INFO03.2: "Tất cả" and a chip per group, each with its number of questions. */
function GroupFilter({ items, selected, onSelect }: GroupFilterProps) {
  const { t } = useTranslation(NS);
  const countOf = (group: FaqGroup | null) =>
    group === null ? items.length : items.filter((item) => item.group === group).length;

  return (
    <>
      <div
        className={`chips ${styles['filter'] ?? ''}`}
        role="group"
        aria-label={t('filter.label')}
      >
        {[null, ...FAQ_GROUPS].map((group) => (
          <button
            key={group ?? 'all'}
            type="button"
            className="chip"
            aria-pressed={group === selected}
            onClick={() => onSelect(group)}
          >
            {group === null ? t('filter.all') : t(`groups.${group}`)}{' '}
            <span className="chip__count">{countOf(group)}</span>
          </button>
        ))}
      </div>
      <p className="visually-hidden" role="status">
        {t('filter.shown', { count: countOf(selected) })}
      </p>
    </>
  );
}
