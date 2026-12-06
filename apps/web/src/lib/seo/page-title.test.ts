// @vitest-environment node
import { expect, test } from 'vitest';

import { formatPageTitle } from '~/lib/seo/page-title';

// The title of every page of the web: the keyword first, the brand of the configuration last (SEO section of the SPEC
// of PCAR-8, "Chung cho mọi trang của web").
test('puts the title of the page first and the brand last', () => {
  expect(formatPageTitle('Something went wrong', 'Lantern Drivers')).toBe(
    'Something went wrong · Lantern Drivers',
  );
});

test('makes the title template of Next from %s', () => {
  expect(formatPageTitle('%s', 'Hoi An Cars')).toBe('%s · Hoi An Cars');
});
