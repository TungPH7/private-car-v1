import { afterEach, describe, expect, it, vi } from 'vitest';

import { MainNav } from '~/features/site/components/main-nav';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52. The main menu of the web (USR-HOME01.3 in the bar, USR-HOME01.30 in the mobile menu): a nav named
// "Main" in the language of the page, with "Routes" linked to the route list of the language, marked as the current
// page on the route list and on the page of each route (AC15). The locale-aware navigation of next-intl needs the App
// Router: a faithful stub stands in for it, as in the test of the header.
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
  it('AC15 is a nav named "Main" with "Routes" linked to the route list of the language', () => {
    renderWithProviders(<MainNav variant="bar" />);

    const nav = screen.getByRole('navigation', { name: 'Main' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Routes', '/en/routes'],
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
});
