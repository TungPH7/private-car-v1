import { describe, expect, it } from 'vitest';

import { navItemAt, SHELL_NAV, visibleNavGroups } from './shell-nav';

const NO_MODULE = () => false;
const EVERY_MODULE = () => true;

describe('the navigation of the sidebar', () => {
  it('shows only the Settings group, with the Holiday theme page, to an account with no module (AC8, AC10)', () => {
    const groups = visibleNavGroups(NO_MODULE);

    expect(groups.map((group) => group.id)).toEqual(['settings']);
    expect(groups[0]?.items.map((item) => item.to)).toEqual(['/settings/holiday-theme']);
  });

  it('AC38 leads the Content group with Routes, for an account that manages the routes', () => {
    const groups = visibleNavGroups((module) => module === 'route');

    expect(groups.map((group) => group.id)).toEqual(['content', 'settings']);
    expect(groups[0]?.items.map((item) => item.to)).toEqual(['/routes']);
  });

  it('AC38 puts Places right under Routes in the Content group, for an account that manages both', () => {
    const groups = visibleNavGroups((module) => module === 'route' || module === 'place');

    expect(groups[0]?.items.map((item) => [item.to, item.labelKey, item.icon])).toEqual([
      ['/routes', 'nav.routes', 'route'],
      ['/places', 'nav.places', 'mapPin'],
    ]);
  });

  it('AC14 ends the Content group with Day trips, after Routes and Places, for an account that manages the three', () => {
    const groups = visibleNavGroups((module) => ['route', 'place', 'tour'].includes(module));

    expect(groups[0]?.items.map((item) => item.to)).toEqual(['/routes', '/places', '/day-trips']);
    expect(groups[0]?.items[2]).toMatchObject({ labelKey: 'nav.dayTrips', icon: 'compass' });
  });

  it('AC19 ends the Content group with Hourly car hire, right after Day trips, for an account that manages both', () => {
    const groups = visibleNavGroups((module) => module === 'tour' || module === 'hourly-hire');

    expect(groups[0]?.items.map((item) => [item.to, item.labelKey, item.icon])).toEqual([
      ['/day-trips', 'nav.dayTrips', 'compass'],
      ['/hourly-car-hire', 'nav.hourlyCarHire', 'clock'],
    ]);
  });

  it('AC12 of PCAR-154 puts Fleet between Hourly car hire and Information pages, for an account that manages it', () => {
    const groups = visibleNavGroups((module) =>
      ['hourly-hire', 'fleet', 'info-page'].includes(module),
    );

    expect(groups[0]?.items.map((item) => [item.to, item.labelKey, item.icon])).toEqual([
      ['/hourly-car-hire', 'nav.hourlyCarHire', 'clock'],
      ['/fleet', 'nav.fleet', 'car'],
      ['/pages', 'nav.infoPages', 'fileText'],
    ]);
    expect(
      visibleNavGroups((module) => module === 'info-page')[0]?.items.map((item) => item.to),
    ).toEqual(['/pages']);
    expect(navItemAt('/fleet/cars/seat-4')?.labelKey).toBe('nav.fleet');
  });

  it('AC18 ends the Content group with Information pages, for an account that manages them', () => {
    const groups = visibleNavGroups((module) => module === 'hourly-hire' || module === 'info-page');

    expect(groups[0]?.items.map((item) => [item.to, item.labelKey, item.icon])).toEqual([
      ['/hourly-car-hire', 'nav.hourlyCarHire', 'clock'],
      ['/pages', 'nav.infoPages', 'fileText'],
    ]);
    expect(
      visibleNavGroups((module) => module === 'info-page')[0]?.items.map((item) => item.to),
    ).toEqual(['/pages']);
  });

  it('shows Hourly car hire only to an account with a permission of the hourly-hire module', () => {
    const groups = visibleNavGroups((module) => module === 'hourly-hire');

    expect(groups[0]?.items.map((item) => item.to)).toEqual(['/hourly-car-hire']);
  });

  it('shows Day trips only to an account with a permission of the tour module', () => {
    const groups = visibleNavGroups((module) => module === 'tour');

    expect(groups[0]?.items.map((item) => item.to)).toEqual(['/day-trips']);
  });

  it('shows Places only to an account with a permission of the place module', () => {
    const groups = visibleNavGroups((module) => module === 'place');

    expect(groups[0]?.items.map((item) => item.to)).toEqual(['/places']);
  });

  it('AC38 adds Exchange rate under Holiday theme, for an account that manages the exchange rate', () => {
    const groups = visibleNavGroups((module) => module === 'exchange-rate');

    expect(groups.map((group) => group.id)).toEqual(['settings']);
    expect(groups[0]?.items.map((item) => item.to)).toEqual([
      '/settings/holiday-theme',
      '/settings/exchange-rate',
    ]);
    expect(groups[0]?.items[1]).toMatchObject({ labelKey: 'nav.exchangeRate', icon: 'banknote' });
  });

  it('AC22, AC26 end the Settings group with Brand, then Contact channels, for an account that manages the settings of the site', () => {
    const groups = visibleNavGroups(
      (module) => module === 'exchange-rate' || module === 'site-settings',
    );

    expect(groups.map((group) => group.id)).toEqual(['settings']);
    expect(groups[0]?.items.map((item) => [item.to, item.labelKey, item.icon])).toEqual([
      ['/settings/holiday-theme', 'nav.holidayTheme', 'sparkles'],
      ['/settings/exchange-rate', 'nav.exchangeRate', 'banknote'],
      ['/settings/brand', 'nav.brand', 'palette'],
      ['/settings/contact-channels', 'nav.contactChannels', 'messageCircle'],
    ]);
  });

  it('hides a group, label included, until it has a first item the account may open (AC10)', () => {
    expect(
      visibleNavGroups(EVERY_MODULE, [
        { id: 'content', labelKey: 'shell.groups.content', items: [] },
      ]),
    ).toEqual([]);
  });

  it('finds the item of a path, for the page title of the mobile top bar', () => {
    expect(SHELL_NAV.length).toBeGreaterThan(0);
    expect(navItemAt('/settings/holiday-theme')?.labelKey).toBe('nav.holidayTheme');
    expect(navItemAt('/settings/holiday-theme/')?.labelKey).toBe('nav.holidayTheme');
    expect(navItemAt('/routes')?.labelKey).toBe('nav.routes');
    expect(navItemAt('/settings/exchange-rate')?.labelKey).toBe('nav.exchangeRate');
    expect(navItemAt('/login')).toBeUndefined();
  });

  it('gives a child page the item of its parent, such as the form of a place under Places', () => {
    expect(navItemAt('/places/new')?.labelKey).toBe('nav.places');
    expect(navItemAt('/places/0193c1f4-7b9a-7a3c-8d2e-aa1c98dead10')?.labelKey).toBe('nav.places');
    expect(navItemAt('/pages/cancellation-policy')?.labelKey).toBe('nav.infoPages');
    expect(navItemAt('/placesx')).toBeUndefined();
  });
});
