import { describe, expect, it } from 'vitest';

import { HELP_LINKS, LEGAL_LINKS } from '~/features/site/model/help-links';

// The links of the footer to the information pages (USR-HOME01.18, USR-HOME01.21; AC4 of Epic PCAR-152): only pages
// that exist. Each Story of the Epic adds the line of its own page; Epic PCAR-154 adds the cars and the drivers (AC9).
describe('the information links of the footer', () => {
  it('AC4 AC9 has About us, the cars, the drivers, How booking works, the FAQ, the Cancellation policy and Contact in "Help", in that order, and the Privacy policy and the Terms in the last row', () => {
    expect(HELP_LINKS.map((link) => link.pathname)).toEqual([
      '/about',
      '/cars',
      '/drivers',
      '/how-booking-works',
      '/faq',
      '/cancellation-policy',
      '/contact',
    ]);
    expect(HELP_LINKS.at(-1)?.key).toBe('contact');
    expect(LEGAL_LINKS.map((link) => link.pathname)).toEqual(['/privacy-policy', '/terms']);
  });
});
