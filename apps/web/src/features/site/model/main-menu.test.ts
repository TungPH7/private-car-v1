import { describe, expect, it } from 'vitest';

import { isCurrentMenuItem, MAIN_MENU_ITEMS } from '~/features/site/model/main-menu';

// Epic PCAR-52. The main menu of the web (USR-HOME01.3, USR-HOME01.30): in this Epic, "Routes" only, linked to the
// route list; it is the current item on the route list and on the page of each route (AC15).

describe('MAIN_MENU_ITEMS', () => {
  it('AC15 holds "Routes" only, linked to the route list, without the language prefix', () => {
    expect(MAIN_MENU_ITEMS).toEqual([{ key: 'routes', pathname: '/routes' }]);
  });
});

describe('isCurrentMenuItem', () => {
  it('AC15 marks "Routes" on the route list', () => {
    expect(isCurrentMenuItem('/routes', '/routes')).toBe(true);
  });

  it('AC15 marks "Routes" on the page of a route', () => {
    expect(isCurrentMenuItem('/routes/da-nang-to-hoi-an', '/routes')).toBe(true);
  });

  it('does not mark "Routes" on the home page', () => {
    expect(isCurrentMenuItem('/', '/routes')).toBe(false);
  });

  it('does not mark "Routes" on a path that only starts with the same letters', () => {
    expect(isCurrentMenuItem('/routes-old', '/routes')).toBe(false);
  });
});
