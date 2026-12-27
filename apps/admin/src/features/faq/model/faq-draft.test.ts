import { describe, expect, it } from 'vitest';

import { MOVE } from '@/hooks/use-ordered-list';

import { type AdminFaqItem, type FaqGroup } from '../api/faq';
import {
  type FaqDraft,
  faqListInputOf,
  isChanged,
  moveInGroup,
  NO_DRAFT,
  settle,
  withDraft,
  withoutItem,
  withSaved,
} from './faq-draft';

// The changes of the list that wait for "Lưu" (ADM-INFO03.3, .4; AC20 of PCAR-152): the order inside each group and the
// switches, over the questions the api holds.

function item(id: string, group: FaqGroup, isVisible = true, version = 1): AdminFaqItem {
  const translations = {
    en: { question: id, answer: 'A' },
    vi: null,
    ko: null,
    zh: null,
    ja: null,
    fr: null,
  };
  return { id, group, isVisible, version, translations };
}

const SAVED = [
  item('b1', 'booking'),
  item('b2', 'booking'),
  item('b3', 'booking'),
  item('p1', 'prices'),
  item('p2', 'prices', false),
];
const ids = (items: readonly AdminFaqItem[]) => items.map(({ id }) => id);

/** The draft after moving `id` up in what `draft` shows. */
function movedUp(id: string, draft: FaqDraft = NO_DRAFT): FaqDraft {
  const order = moveInGroup(withDraft(SAVED, draft), id, MOVE.up);
  return { ...draft, order };
}

describe('the draft of the FAQ list', () => {
  it('shows the saved list, and changes nothing, while it is empty', () => {
    expect(withDraft(SAVED, NO_DRAFT)).toEqual(SAVED);
    expect(isChanged(SAVED, NO_DRAFT)).toBe(false);
  });

  it('swaps a question with its neighbour of the same group, never across groups', () => {
    const shown = withDraft(SAVED, movedUp('b3'));

    expect(ids(shown)).toEqual(['b1', 'b3', 'b2', 'p1', 'p2']);
    expect(moveInGroup(SAVED, 'p1', MOVE.up)).toBeNull();
    expect(moveInGroup(SAVED, 'b3', MOVE.down)).toBeNull();
    expect(moveInGroup(SAVED, 'gone', MOVE.up)).toBeNull();
    expect(isChanged(SAVED, movedUp('b3'))).toBe(true);
  });

  it('is no change any more once the list is back as it was saved', () => {
    const back = moveInGroup(withDraft(SAVED, movedUp('b3')), 'b3', MOVE.down);

    expect(isChanged(SAVED, { order: back, visible: new Map() })).toBe(false);
    expect(isChanged(SAVED, { order: null, visible: new Map([['p2', true]]) })).toBe(true);
    expect(isChanged(SAVED, { order: null, visible: new Map([['p2', false]]) })).toBe(false);
  });

  it('sends every question once, in the order on screen, with its switch and the version it was read with', () => {
    const draft = { ...movedUp('b2'), visible: new Map([['b1', false]]) };

    expect(faqListInputOf(withDraft(SAVED, draft))).toEqual({
      items: [
        { id: 'b2', isVisible: true, version: 1 },
        { id: 'b1', isVisible: false, version: 1 },
        { id: 'b3', isVisible: true, version: 1 },
        { id: 'p1', isVisible: true, version: 1 },
        { id: 'p2', isVisible: false, version: 1 },
      ],
    });
  });
});

describe('a question the dialog saved or deleted', () => {
  it('stays in its place with its new version, and the waiting changes of the others stay', () => {
    const saved = item('b2', 'booking', false, 2);
    const before = SAVED[1];
    const draft = {
      ...movedUp('b2'),
      visible: new Map([
        ['b2', true],
        ['p2', true],
      ]),
    };

    const list = withSaved(SAVED, saved);
    const settled = settle(draft, saved.id, before?.group === saved.group);
    const shown = withDraft(list, settled);

    expect(ids(list)).toEqual(ids(SAVED));
    expect(ids(shown)).toEqual(['b2', 'b1', 'b3', 'p1', 'p2']);
    // The dialog has saved the switch of b2: nothing waits for it any more.
    expect(shown[0]).toEqual(saved);
    expect(shown[4]?.isVisible).toBe(true);
  });

  it('goes last in its new group, whatever waits in the list', () => {
    const saved = item('b2', 'prices', true, 2);

    const list = withSaved(SAVED, saved);

    expect(ids(list)).toEqual(['b1', 'b3', 'p1', 'p2', 'b2']);
    expect(ids(withDraft(list, settle(movedUp('p2'), 'b2', false)))).toEqual([
      'b1',
      'b3',
      'p2',
      'p1',
      'b2',
    ]);
    expect(isChanged(list, settle(NO_DRAFT, 'b2', false))).toBe(false);
  });

  it('goes last in its group when it is new', () => {
    const list = withSaved(SAVED, item('b4', 'booking'));

    expect(ids(list)).toEqual(['b1', 'b2', 'b3', 'b4', 'p1', 'p2']);
    expect(ids(withDraft(list, movedUp('b3')))).toEqual(['b1', 'b3', 'b2', 'b4', 'p1', 'p2']);
  });

  it('leaves the list and the draft once deleted', () => {
    const list = withoutItem(SAVED, 'b1');

    expect(ids(list)).toEqual(['b2', 'b3', 'p1', 'p2']);
    const settled = settle({ ...movedUp('b1'), visible: new Map([['b1', false]]) }, 'b1', false);
    expect(isChanged(list, settled)).toBe(false);
  });
});
