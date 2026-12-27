// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { faqGroupsOf } from '~/features/info-pages/model/faq-groups';
import { type FaqGroup, type FaqItem } from '~/lib/info-pages/faq-schema';

// The groups of the FAQ (USR-INFO04 of Epic PCAR-152; AC8, AC9): in their fixed order, each with its questions in the
// order of the admin, and none for a group with no question in the language.

const item = (id: string, group: FaqGroup): FaqItem => ({ id, group, question: id, answer: id });
const idsOf = (items: readonly FaqItem[]) =>
  faqGroupsOf(items).map(({ group, items: questions }) => [group, questions.map(({ id }) => id)]);

describe('faqGroupsOf', () => {
  it('AC8 has the groups in their order, whatever the order of the answer, and each question in the order of the admin', () => {
    expect(
      idsOf([
        item('c1', 'changes'),
        item('b2', 'booking'),
        item('p1', 'prices'),
        item('a1', 'airport'),
        item('b1', 'booking'),
      ]),
    ).toEqual([
      ['booking', ['b2', 'b1']],
      ['prices', ['p1']],
      ['airport', ['a1']],
      ['changes', ['c1']],
    ]);
  });

  it('AC8 leaves out a group with no question', () => {
    expect(idsOf([item('c1', 'changes'), item('p1', 'prices')])).toEqual([
      ['prices', ['p1']],
      ['changes', ['c1']],
    ]);
  });

  it('AC9 has no group when no question shows', () => {
    expect(idsOf([])).toEqual([]);
  });
});
