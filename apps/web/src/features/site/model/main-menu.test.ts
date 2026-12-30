import { describe, expect, it } from 'vitest';

import {
  isCurrentMenuItem,
  MAIN_MENU_ITEMS,
  type MainMenuItem,
} from '~/features/site/model/main-menu';

// Epics PCAR-52 and PCAR-104. The main menu of the web (USR-HOME01.3, USR-HOME01.30): "Routes", linked to the route
// list and current on it and on the page of each route (AC15 of PCAR-52); then "Day trips", linked to the list of day
// trips and current on it, on the page of each tour and on the page of the hourly car hire (AC3 of PCAR-104); then
// "Cars" and "Drivers", each current on its own page (AC9 of PCAR-154).

function item(key: MainMenuItem['key']): MainMenuItem {
  const found = MAIN_MENU_ITEMS.find((candidate) => candidate.key === key);
  if (found === undefined) throw new Error(`the main menu has no item ${key}`);
  return found;
}

describe('MAIN_MENU_ITEMS', () => {
  it('AC9 holds "Routes", "Day trips", "Cars", then "Drivers", each linked to its page, without the language prefix', () => {
    expect(MAIN_MENU_ITEMS.map(({ key, pathname }) => [key, pathname])).toEqual([
      ['routes', '/routes'],
      ['dayTrips', '/day-trips'],
      ['cars', '/cars'],
      ['drivers', '/drivers'],
    ]);
  });
});

describe('isCurrentMenuItem', () => {
  it.each(['/routes', '/routes/da-nang-to-hoi-an'])(
    'AC15 marks "Routes" only on %s',
    (pathname) => {
      expect(isCurrentMenuItem(pathname, item('routes'))).toBe(true);
      expect(isCurrentMenuItem(pathname, item('dayTrips'))).toBe(false);
    },
  );

  it.each(['/day-trips', '/day-trips/hue-city-tour-3-sites', '/hourly-car-hire'])(
    'AC3 marks "Day trips" only on %s',
    (pathname) => {
      expect(isCurrentMenuItem(pathname, item('dayTrips'))).toBe(true);
      expect(isCurrentMenuItem(pathname, item('routes'))).toBe(false);
    },
  );

  it.each([
    ['cars', '/cars'],
    ['drivers', '/drivers'],
  ] as const)('AC9 marks "%s" only on %s', (key, pathname) => {
    const current = MAIN_MENU_ITEMS.filter((entry) => isCurrentMenuItem(pathname, entry));
    expect(current.map((entry) => entry.key)).toEqual([key]);
  });

  it.each(['/', '/routes-old', '/day-trips-old', '/hourly-car-hire-old', '/cars-old', '/about'])(
    'marks no item on %s',
    (pathname) => {
      expect(MAIN_MENU_ITEMS.filter((entry) => isCurrentMenuItem(pathname, entry))).toEqual([]);
    },
  );
});
