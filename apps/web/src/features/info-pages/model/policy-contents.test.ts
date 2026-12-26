import { describe, expect, it } from 'vitest';

import { policyContents } from '~/features/info-pages/model/policy-contents';
import { parseMarkdown } from '~/lib/markdown/parse-markdown';

// The table of contents of a policy (USR-INFO05.4 of Epic PCAR-152; AC1): one row per `##` of the text, in its order.
describe('policyContents', () => {
  it('AC1 has a row for each ## in the order of the text, with the id Markdown gives it', () => {
    const blocks = parseMarkdown('Lead\n\n## 무료 취소\n\nText\n\n### Not a row\n\n## No-show');

    expect(policyContents(blocks, 'Lantern Drivers')).toEqual([
      { id: 'section-1', title: '무료 취소' },
      { id: 'section-2', title: 'No-show' },
    ]);
  });

  it('writes a row as plain text, with the name of the brand', () => {
    const blocks = parseMarkdown('## **Book** with {brand}, see [{brand} FAQ](/faq) **[now](/a)**');

    expect(policyContents(blocks, '**Hoi An** Cars')).toEqual([
      { id: 'section-1', title: 'Book with **Hoi An** Cars, see **Hoi An** Cars FAQ now' },
    ]);
  });

  it('has no row for a text with no ##', () => {
    expect(policyContents(parseMarkdown('Only a text.\n\n### Small'), 'B')).toEqual([]);
  });
});
