import { afterEach, describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { MainNav } from '~/features/site/components/main-nav';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epics PCAR-52 and PCAR-104. The main menu of the web (USR-HOME01.3 in the bar, USR-HOME01.30 in the mobile menu): a nav named
// "Main" in the language of the page, with "Routes" linked to the route list of the language, marked as the current
// page on the route list and on the page of each route (AC15); then "Day trips", linked to the list of day trips and
// marked on it, on the page of each tour and on the hourly car hire (AC3 of PCAR-104); then "Cars" and "Drivers",
// linked to the pages of Epic PCAR-154 and marked on them (AC9). The locale-aware navigation of
// next-intl needs the App Router: a faithful stub stands in for it, as in the test of the header.
const navigation = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('~/i18n/navigation', () => ({
  usePathname: () => navigation.pathname,
  getPathname: ({ href, locale }: { href: string; locale: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

afterEach(() => {
  navigation.pathname = '/';
});

describe('<MainNav />', () => {
  it('AC9 is a nav named "Main" with "Routes", "Day trips", "Cars", then "Drivers", linked to the pages of the language', () => {
    renderWithProviders(<MainNav variant="bar" />);

    const nav = screen.getByRole('navigation', { name: 'Main' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Routes', '/en/routes'],
      ['Day trips', '/en/day-trips'],
      ['Cars', '/en/cars'],
      ['Drivers', '/en/drivers'],
    ]);
  });

  it('AC15 names the nav and writes "Routes" in the language of the page', () => {
    renderWithProviders(<MainNav variant="bar" />, { locale: 'vi' });

    const nav = screen.getByRole('navigation', { name: 'Menu chính' });
    expect(within(nav).getByRole('link', { name: 'Tuyến xe' })).toHaveAttribute(
      'href',
      '/vi/routes',
    );
  });

  it('AC15 does not mark "Routes" as the current page on the home page', () => {
    renderWithProviders(<MainNav variant="bar" />);

    expect(screen.getByRole('link', { name: 'Routes' })).not.toHaveAttribute('aria-current');
  });

  it('AC15 marks "Routes" as the current page on the route list', () => {
    navigation.pathname = '/routes';
    renderWithProviders(<MainNav variant="bar" />);

    expect(screen.getByRole('link', { name: 'Routes' })).toHaveAttribute('aria-current', 'page');
  });

  it('AC15 marks "Routes" as the current page on the page of a route', () => {
    navigation.pathname = '/routes/da-nang-to-hoi-an';
    renderWithProviders(<MainNav variant="menu" />);

    expect(screen.getByRole('link', { name: 'Routes' })).toHaveAttribute('aria-current', 'page');
  });

  it('ends each row of the mobile menu with an arrow that screen readers skip', () => {
    renderWithProviders(<MainNav variant="menu" />);

    const svg = screen.getByRole('link', { name: 'Routes' }).querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
  });

  it('has no arrow in the bar', () => {
    renderWithProviders(<MainNav variant="bar" />);

    expect(screen.getByRole('link', { name: 'Routes' }).querySelector('svg')).toBeNull();
  });

  it.each<[Locale, string]>([
    ['en', 'Day trips'],
    ['vi', 'Tour trong ngày'],
    ['ko', '당일 투어'],
    ['zh', '一日游'],
    ['ja', '日帰りツアー'],
    ['fr', "Excursions d'une journée"],
  ])('AC3 in %s, writes "Day trips" in the language of the page', (locale, name) => {
    renderWithProviders(<MainNav variant="bar" />, { locale });

    expect(screen.getByRole('link', { name })).toHaveAttribute('href', `/${locale}/day-trips`);
  });

  it.each<[Locale, string, string]>([
    ['en', 'Cars', 'Drivers'],
    ['vi', 'Đội xe', 'Tài xế'],
    ['ko', '차량', '기사'],
    ['zh', '车型', '司机'],
    ['ja', '車両', 'ドライバー'],
    ['fr', 'Voitures', 'Chauffeurs'],
  ])(
    'AC9 in %s, writes "Cars" and "Drivers" with the words of the SEO section of the SPEC',
    (locale, cars, drivers) => {
      renderWithProviders(<MainNav variant="menu" />, { locale });

      expect(screen.getByRole('link', { name: cars })).toHaveAttribute('href', `/${locale}/cars`);
      expect(screen.getByRole('link', { name: drivers })).toHaveAttribute(
        'href',
        `/${locale}/drivers`,
      );
    },
  );

  it.each([
    ['/cars', 'Cars'],
    ['/drivers', 'Drivers'],
  ])('AC9 on %s, marks "%s" only as the current page', (pathname, name) => {
    navigation.pathname = pathname;
    renderWithProviders(<MainNav variant="bar" />);

    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current.map((link) => link.textContent)).toEqual([name]);
  });

  it.each(['/day-trips', '/day-trips/hue-city-tour-3-sites', '/hourly-car-hire'])(
    'AC3 marks "Day trips" only as the current page on %s',
    (pathname) => {
      navigation.pathname = pathname;
      renderWithProviders(<MainNav variant="bar" />);

      expect(screen.getByRole('link', { name: 'Day trips' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(screen.getByRole('link', { name: 'Routes' })).not.toHaveAttribute('aria-current');
    },
  );
});
