import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { type ParseKeys } from 'i18next';

import { useUnsavedGuard } from '@/components/form/use-unsaved-guard';
import { MOVE, type Move } from '@/hooks/use-ordered-list';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import {
  type AdminFaqItem,
  type FaqGroup,
  faqItemsQueryOptions,
  faqKeys,
  isFaqListStale,
  useFaqItems,
  useSaveFaqList,
} from '../api/faq';
import {
  faqListInputOf,
  isChanged,
  moveInGroup,
  NO_DRAFT,
  settle,
  withDraft,
  withoutItem,
  withSaved,
} from '../model/faq-draft';
import { FAQ_LIMITS } from '../model/faq-rules';

// The logic of the list of the FAQ (ADM-INFO03.1–.4; AC20 of PCAR-152): the filter, the order and the switches that wait
// for "Lưu", the save of the whole list with what a failed one says, and the dialog that adds, edits and deletes a
// question. What the dialog saves goes into the list from the answer of the api, with its new version. The list is then
// read again only when nothing waits in it: a reload would put new versions under the waiting changes, and the next save
// would go over a change made elsewhere that the admin never saw, instead of getting its 409.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** The message of a failed save of the list (ADM-INFO03.4), as a key of the faq namespace. */
export const LIST_ERROR = {
  forbidden: 'errors.forbidden',
  stale: 'errors.stale',
  failed: 'errors.saveFailed',
} as const satisfies Record<string, ParseKeys<'faq'>>;

type ListErrorKey = (typeof LIST_ERROR)[keyof typeof LIST_ERROR];

/** What a failed save says; nothing for a 401, as the admin goes to sign in again. */
function listErrorKeyOf(error: unknown): ListErrorKey | null {
  const status = isApiError(error) ? error.status : undefined;
  if (status === HTTP_UNAUTHORIZED) return null;
  if (status === HTTP_FORBIDDEN) return LIST_ERROR.forbidden;
  return isFaqListStale(error) ? LIST_ERROR.stale : LIST_ERROR.failed;
}

/** Where a moved question is now in its group, for the status a screen reader reads. */
interface MovedQuestion {
  item: AdminFaqItem;
  position: number;
  count: number;
}

interface DialogState {
  /** One more each time the dialog opens, so each opening starts from its own question. */
  session: number;
  open: boolean;
  /** The question to edit, its switch as the list shows it, or null for a new one. */
  item: AdminFaqItem | null;
}

export function useFaqList() {
  const queryClient = useQueryClient();
  const query = useFaqItems();
  const save = useSaveFaqList();
  const { savedAt, markSaved, clear } = useSaveStatus();
  const baseId = useId();
  const [draft, setDraft] = useState(NO_DRAFT);
  const [filter, setFilter] = useState<FaqGroup | null>(null);
  const [moved, setMoved] = useState<MovedQuestion | null>(null);
  const [dialog, setDialog] = useState<DialogState>({ session: 0, open: false, item: null });
  const [dialogUnsaved, setDialogUnsaved] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // The button to focus once the rows have rendered, after a move: a new object each time.
  const [moveFocus, setMoveFocus] = useState<{ id: string } | null>(null);
  const [titleFocus, setTitleFocus] = useState(0);

  const saved = query.data ?? [];
  const items = withDraft(saved, draft);
  const changed = isChanged(saved, draft);
  const wasChanged = useRef(changed);
  const guard = useUnsavedGuard(changed || dialogUnsaved);
  const loadStatus = isApiError(query.error) ? query.error.status : undefined;

  // The save status line belongs to this page: another page does not report it (ADM-ERR01).
  useEffect(() => clear, [clear]);

  // Signed out, or the session ended, while the list loads: sign in again, then the admin comes back to this page.
  useEffect(() => {
    if (loadStatus === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
  }, [loadStatus]);

  // A browser drops the focus of an element the DOM moves: the button just pressed takes it back.
  useEffect(() => {
    if (moveFocus !== null) document.getElementById(moveFocus.id)?.focus();
  }, [moveFocus]);

  // The button that opened the dialog went away with its row, or with the empty list.
  useEffect(() => {
    if (titleFocus > 0) titleRef.current?.focus({ preventScroll: true });
  }, [titleFocus]);

  // The save bar goes away once nothing waits; when the focus was on one of its buttons, it moves to the list.
  useEffect(() => {
    if (wasChanged.current && !changed && document.activeElement === document.body)
      titleRef.current?.focus({ preventScroll: true });
    wasChanged.current = changed;
  }, [changed]);

  function moveButtonId(id: string, step: Move): string {
    return `${baseId}-${id}-${step === MOVE.up ? 'up' : 'down'}`;
  }

  /** A message of the last save no longer speaks of the list on screen. */
  function forgetError() {
    if (save.isError) save.reset();
  }

  function move(id: string, step: Move) {
    const order = moveInGroup(items, id, step);
    const item = items.find((candidate) => candidate.id === id);
    if (order === null || !item) return;
    const group = items.filter((other) => other.group === item.group);
    setDraft((current) => ({ ...current, order }));
    setMoved({ item, position: group.indexOf(item) + step + 1, count: group.length });
    setMoveFocus({ id: moveButtonId(id, step) });
    forgetError();
  }

  function setVisible(id: string, isVisible: boolean) {
    setDraft((current) => ({
      ...current,
      visible: new Map(current.visible).set(id, isVisible),
    }));
    forgetError();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed || save.isPending) return;
    save.mutate(faqListInputOf(items), {
      onSuccess: () => {
        // 204 has no body: the time of the save is the time of the device.
        markSaved(new Date().toISOString());
        // What changed while the save ran still waits.
        setDraft((current) => (current === draft ? NO_DRAFT : current));
      },
      onError: (error) => {
        if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
      },
    });
  }

  /** "Hủy thay đổi": the saved order and switches again. */
  function discard() {
    setDraft(NO_DRAFT);
    setMoved(null);
    forgetError();
  }

  /** After a stale save: the list as it is saved now. When it does not load, nothing changes, and its message stays. */
  async function reload() {
    const { isSuccess } = await query.refetch();
    if (isSuccess) discard();
  }

  /** Not while the list saves: each question is about to get a new version. */
  function openDialog(item: AdminFaqItem | null) {
    if (save.isPending) return;
    setDialog(({ session }) => ({ session: session + 1, open: true, item }));
  }

  function closeDialog() {
    setDialog((current) => ({ ...current, open: false }));
  }

  /** The list after the dialog saved or deleted a question, and nothing that waited for it. */
  function settleItem(next: AdminFaqItem[], id: string, keepsPlace: boolean) {
    const waiting = settle(draft, id, keepsPlace);
    queryClient.setQueryData(faqItemsQueryOptions().queryKey, next);
    setDraft(waiting);
    setMoved(null);
    forgetError();
    if (!isChanged(next, waiting))
      void queryClient.invalidateQueries({ queryKey: faqKeys.items() });
    markSaved(new Date().toISOString());
    closeDialog();
  }

  function onItemSaved(item: AdminFaqItem) {
    const before = saved.find(({ id }) => id === item.id);
    // The button of an empty list goes away with it.
    if (items.length === 0 || shown.length === 0) setTitleFocus((count) => count + 1);
    settleItem(withSaved(saved, item), item.id, before?.group === item.group);
  }

  function onItemDeleted(id: string) {
    setTitleFocus((count) => count + 1);
    settleItem(withoutItem(saved, id), id, false);
  }

  const shown = filter === null ? items : items.filter((item) => item.group === filter);

  return {
    isLoading: query.isPending,
    loadFailed: query.isLoadingError && loadStatus !== HTTP_UNAUTHORIZED,
    forbidden: loadStatus === HTTP_FORBIDDEN,
    retry: () => void query.refetch(),
    /** Every question, or undefined until the first load. */
    items: query.data && items,
    canAdd: query.data !== undefined && items.length < FAQ_LIMITS.items,
    isFull: items.length >= FAQ_LIMITS.items,
    filter,
    setFilter,
    shown,
    move,
    moveButtonId,
    moved,
    setVisible,
    changed,
    submit,
    discard,
    reload: () => void reload(),
    isSaving: save.isPending,
    saveErrorKey: save.isError ? listErrorKeyOf(save.error) : null,
    savedAt,
    guard,
    titleRef,
    dialog,
    openDialog,
    closeDialog,
    setDialogUnsaved,
    onItemSaved,
    onItemDeleted,
  };
}
