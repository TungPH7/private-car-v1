import { arrange, type Move, moved } from '@/hooks/use-ordered-list';

import { type AdminFaqItem, FAQ_GROUPS, type FaqListInput } from '../api/faq';

// The changes of the FAQ list that wait for "Lưu" (ADM-INFO03.3, .4; AC20 of PCAR-152), framework-free. The dialog saves
// a question at once (ADM-INFO03.5, .6), so the waiting changes are kept beside the saved list, not in a copy of it: a
// question the dialog saves or deletes changes the list under them, and theirs stay.

export interface FaqDraft {
  /** The ids in the order on screen, or null while no question has moved. */
  order: readonly string[] | null;
  /** The switches the admin turned, by the id of their question. */
  visible: ReadonlyMap<string, boolean>;
}

export const NO_DRAFT: FaqDraft = { order: null, visible: new Map() };

/** The questions group by group, as the web and the api order them, each group in the order it comes. */
function byGroup(items: readonly AdminFaqItem[]): AdminFaqItem[] {
  return FAQ_GROUPS.flatMap((group) => items.filter((item) => item.group === group));
}

/** The list on screen: the saved one with the waiting changes over it. */
export function withDraft(saved: readonly AdminFaqItem[], draft: FaqDraft): AdminFaqItem[] {
  const items = saved.map((item) => {
    const isVisible = draft.visible.get(item.id) ?? item.isVisible;
    return isVisible === item.isVisible ? item : { ...item, isVisible };
  });
  return byGroup(draft.order ? arrange(items, draft.order) : items);
}

/** Whether the list on screen differs from the saved one: a change taken back is none. */
export function isChanged(saved: readonly AdminFaqItem[], draft: FaqDraft): boolean {
  const before = withDraft(saved, NO_DRAFT);
  return withDraft(saved, draft).some((item, index) => {
    const other = before[index];
    return item.id !== other?.id || item.isVisible !== other.isVisible;
  });
}

/** The order after a question swaps with its neighbour of the same group, or null when it has none on that side. */
export function moveInGroup(
  shown: readonly AdminFaqItem[],
  id: string,
  step: Move,
): string[] | null {
  const group = shown.find((item) => item.id === id)?.group;
  const idsOf = (items: readonly AdminFaqItem[]) => items.map((item) => item.id);
  const next = moved(idsOf(shown.filter((item) => item.group === group)), id, step);
  if (next === null) return null;
  return [...next, ...idsOf(shown.filter((item) => item.group !== group))];
}

/** The body of PUT faq-list: every question once, in the order on screen, with the version the list was read with. */
export function faqListInputOf(shown: readonly AdminFaqItem[]): FaqListInput {
  return { items: shown.map(({ id, isVisible, version }) => ({ id, isVisible, version })) };
}

/** The saved list once the dialog saved `item`: in its place, or last in its group when it is new there. */
export function withSaved(items: readonly AdminFaqItem[], item: AdminFaqItem): AdminFaqItem[] {
  const keepsPlace = items.some(({ id, group }) => id === item.id && group === item.group);
  if (keepsPlace) return items.map((other) => (other.id === item.id ? item : other));
  return byGroup([...withoutItem(items, item.id), item]);
}

export function withoutItem(items: readonly AdminFaqItem[], id: string): AdminFaqItem[] {
  return items.filter((item) => item.id !== id);
}

/** The waiting changes once the dialog saved or deleted a question: none for its switch, nor for a place it left. */
export function settle(draft: FaqDraft, id: string, keepsPlace: boolean): FaqDraft {
  const visible = new Map(draft.visible);
  visible.delete(id);
  const order = keepsPlace ? draft.order : (draft.order?.filter((other) => other !== id) ?? null);
  return { order, visible };
}
