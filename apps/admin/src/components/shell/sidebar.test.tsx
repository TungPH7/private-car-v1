import { describe, expect, it } from 'vitest';

import { renderWithProviders, screen, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { Sidebar } from './sidebar';

const HOLIDAY_THEME = '/settings/holiday-theme';
const NO_MODULE = () => false;

function renderSidebar(
  account: React.ReactNode = null,
  hasModule: (module: string) => boolean = NO_MODULE,
) {
  return renderWithProviders(
    <Sidebar brandName="Lantern Drivers" account={account} hasModule={hasModule} />,
    { route: HOLIDAY_THEME },
  );
}

describe('Sidebar', () => {
  it('is the admin navigation, with the wordmark and its tagline leading to / (ADM-SET01.1, .2)', () => {
    renderSidebar();

    const sidebar = screen.getByRole('complementary', { name: 'Admin navigation' });
    const wordmark = within(sidebar).getByRole('link', { name: /Lantern Drivers/ });
    expect(wordmark).toHaveAttribute('href', '/');
    expect(wordmark).toHaveTextContent('Content admin');
  });

  it('shows the brand name it is given', () => {
    renderWithProviders(
      <Sidebar brandName="Lantern Drivers Hội An" account={null} hasModule={NO_MODULE} />,
    );

    expect(screen.getByRole('link', { name: /Lantern Drivers Hội An/ })).toBeInTheDocument();
  });

  it('has only the Settings group, its Holiday theme item marked as the page in view (AC8, AC10)', () => {
    renderSidebar();

    const navigation = screen.getByRole('navigation');
    expect(
      within(navigation)
        .getAllByRole('group')
        .map((group) => group.textContent),
    ).toEqual(['SettingsHoliday theme']);
    expect(within(navigation).getByRole('group', { name: 'Settings' })).toBeInTheDocument();
    expect(within(navigation).queryByText('Content')).not.toBeInTheDocument();
    expect(within(navigation).getByRole('link', { name: 'Holiday theme' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('AC38 leads with the Content group and its Routes item for an account that manages the routes', () => {
    renderSidebar(null, (module) => module === 'route');

    const navigation = screen.getByRole('navigation');
    expect(
      within(navigation)
        .getAllByRole('group')
        .map((group) => group.textContent),
    ).toEqual(['ContentRoutes', 'SettingsHoliday theme']);
    expect(within(navigation).getByRole('link', { name: 'Routes' })).toHaveAttribute(
      'href',
      '/routes',
    );
  });

  it('AC38 lists Places right under Routes for an account that manages both', () => {
    renderSidebar(null, (module) => module === 'route' || module === 'place');

    const content = screen.getByRole('group', { name: 'Content' });
    expect(
      within(content)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Routes', '/routes'],
      ['Places', '/places'],
    ]);
  });

  it('keeps the item of a page current on its child pages, as aria-current="true" (ADM-ROUT01.1)', () => {
    renderWithProviders(
      <Sidebar brandName="Lantern Drivers" account={null} hasModule={() => true} />,
      { route: '/places/new' },
    );

    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Routes' })).not.toHaveAttribute('aria-current');
  });

  it('marks the item of the page in view as aria-current="page"', () => {
    renderWithProviders(
      <Sidebar brandName="Lantern Drivers" account={null} hasModule={() => true} />,
      { route: '/places' },
    );

    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('aria-current', 'page');
  });

  it('speaks the language of the admin', async () => {
    await testI18n.changeLanguage('vi');
    renderSidebar();

    expect(screen.getByRole('complementary', { name: 'Điều hướng quản trị' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Quản trị nội dung/ })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Cài đặt' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Giao diện tối' })).toBeInTheDocument();
  });

  it('switches to dark mode and keeps the choice (ADM-SET01.7, AC20)', async () => {
    const { user, store } = renderSidebar();
    const darkMode = screen.getByRole('switch', { name: 'Dark mode' });
    expect(darkMode).toHaveAttribute('aria-checked', 'false');

    await user.click(darkMode);

    expect(darkMode).toHaveAttribute('aria-checked', 'true');
    expect(store.getState().theme.theme).toBe('dark');
  });

  it('holds the account block it is given, at its foot', () => {
    renderSidebar(<button type="button">Account block</button>);

    expect(
      within(screen.getByRole('complementary')).getByRole('button', { name: 'Account block' }),
    ).toBeInTheDocument();
  });
});
