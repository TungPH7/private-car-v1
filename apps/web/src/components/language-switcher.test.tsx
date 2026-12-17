import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { renderWithProviders, screen, within } from '~/testing/render';

// USR-HOME01.5, the language switcher (AC12, AC13). The locale-aware navigation of next-intl needs the App Router, so a
// faithful stub stands in for it (localePrefix 'always'); the E2E of AC12 follows the real links.
const navigation = vi.hoisted(() => ({ pathname: '/about' }));
vi.mock('~/i18n/navigation', () => ({
  usePathname: () => navigation.pathname,
  getPathname: ({ href, locale }: { href: string; locale: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

import { type RouteSlugMap } from '~/lib/routes/route-slug-map';

import { LanguageSwitcher } from './language-switcher';

// The query of the page the switcher reads when it opens: a stand-in location, since jsdom cannot change its URL.
const realLocation = window.location;

function stubLocation(search: string) {
  vi.stubGlobal('location', {
    href: `${realLocation.origin}/en/about${search}`,
    origin: realLocation.origin,
    pathname: '/en/about',
    search,
  });
}

// A row is a plain link, so the browser loads the page in full; jsdom cannot navigate, so clicks stop at the document,
// after React has handled them, and record whether the switcher took the default action away.
const clicksTakenOver: boolean[] = [];
const preventNavigation = (event: Event) => {
  clicksTakenOver.push(event.defaultPrevented);
  event.preventDefault();
};

beforeEach(() => {
  navigation.pathname = '/about';
  stubLocation('');
  clicksTakenOver.length = 0;
  document.addEventListener('click', preventNavigation);
});

afterEach(() => {
  document.removeEventListener('click', preventNavigation);
  vi.unstubAllGlobals();
});

const openList = async (user: ReturnType<typeof renderWithProviders>['user']) => {
  await user.click(screen.getByRole('button', { name: 'Language: English' }));
  return screen.getByRole('list');
};

describe('LanguageSwitcher', () => {
  test('shows the code of the current language on a closed disclosure button', () => {
    renderWithProviders(<LanguageSwitcher />, { locale: 'en' });

    const button = screen.getByRole('button', { name: 'Language: English' });
    expect(button).toHaveTextContent('EN');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('names the button in the language of the page', () => {
    renderWithProviders(<LanguageSwitcher />, { locale: 'vi' });

    expect(screen.getByRole('button', { name: 'Ngôn ngữ: Tiếng Việt' })).toHaveTextContent('VI');
  });

  test('AC13 opens the list of the six languages, each in its own name, the current one marked', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'en' });

    const list = await openList(user);

    const button = screen.getByRole('button', { name: 'Language: English' });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAttribute('aria-controls', list.id);
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'EnglishEN',
      'Tiếng ViệtVI',
      '한국어KO',
      '简体中文ZH',
      '日本語JA',
      'FrançaisFR',
    ]);
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([
      'true',
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  test('AC12 links each row to the same page in its language, with the hreflang and lang of that language', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'ko' });

    await user.click(screen.getByRole('button', { name: '언어: 한국어' }));

    const rows = within(screen.getByRole('list'))
      .getAllByRole('link')
      .map((link) => [
        link.getAttribute('href'),
        link.getAttribute('hreflang'),
        link.getAttribute('lang'),
      ]);
    expect(rows).toEqual([
      ['/en/about', 'en', 'en'],
      ['/vi/about', 'vi', 'vi'],
      ['/ko/about', 'ko', 'ko'],
      ['/zh/about', 'zh-Hans', 'zh-Hans'],
      ['/ja/about', 'ja', 'ja'],
      ['/fr/about', 'fr', 'fr'],
    ]);
  });

  test('AC12 keeps the query of the page when a language is chosen', async () => {
    stubLocation('?gclid=test-123&utm_source=google');
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'en' });

    const list = await openList(user);

    expect(within(list).getByRole('link', { name: /简体中文/ })).toHaveAttribute(
      'href',
      '/zh/about?gclid=test-123&utm_source=google',
    );
  });

  test('AC12 makes each row a plain link the browser loads in full, and closes the list on a choice', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'en' });

    const list = await openList(user);
    await user.click(within(list).getByRole('link', { name: /Français/ }));

    // The switcher does not take the click over: the default action, a full load of the href, stays with the browser.
    expect(clicksTakenOver.at(-1)).toBe(false);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('closes on Escape and gives the focus back to the button', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'en' });

    const list = await openList(user);
    within(list).getAllByRole('link')[2]?.focus();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Language: English' })).toHaveFocus();
  });

  test('closes on a click outside', async () => {
    const { user } = renderWithProviders(
      <>
        <LanguageSwitcher />
        <p>Outside</p>
      </>,
      { locale: 'en' },
    );

    await openList(user);
    await user.click(screen.getByText('Outside'));

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('closes when the focus leaves it', async () => {
    const { user } = renderWithProviders(
      <>
        <LanguageSwitcher />
        <button type="button">Next control</button>
      </>,
      { locale: 'en' },
    );

    const list = await openList(user);
    within(list).getAllByRole('link')[5]?.focus();
    await user.tab();

    expect(screen.getByRole('button', { name: 'Next control' })).toHaveFocus();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('toggles the list closed with its button', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'en' });

    await openList(user);
    await user.click(screen.getByRole('button', { name: 'Language: English' }));

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('opens the list on the end of its button when there is room on the left, as in the header', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'en' });
    const button = screen.getByRole('button', { name: 'Language: English' });
    // The list is at least --menu-min-w wide; jsdom computes no style, so the test gives it that width.
    const list = document.getElementById(button.getAttribute('aria-controls') ?? '');
    list?.style.setProperty('min-width', '232px');
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(1200, 16, 80, 40));

    await user.click(button);

    expect(screen.getByRole('list')).toHaveAttribute('data-align', 'end');
  });

  test('opens the list on the start of its button when the left of the screen has no room for it', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'en' });
    const button = screen.getByRole('button', { name: 'Language: English' });
    const list = document.getElementById(button.getAttribute('aria-controls') ?? '');
    list?.style.setProperty('min-width', '232px');
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(8, 8, 80, 40));

    await user.click(button);

    expect(screen.getByRole('list')).toHaveAttribute('data-align', 'start');
  });

  test('AC28 on the page of a route, links each language to the same route by its slug there, or to its route list', async () => {
    navigation.pathname = '/routes/hoi-an-to-hue';
    const routeSlugs: RouteSlugMap = {
      'hoi-an-to-hue': { en: 'hoi-an-to-hue', ko: 'hoi-an-to-hue-ko', fr: 'hoi-an-a-hue' },
    };
    const { user } = renderWithProviders(<LanguageSwitcher routeSlugs={routeSlugs} />, {
      locale: 'en',
    });

    const list = await openList(user);

    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      '/en/routes/hoi-an-to-hue',
      '/vi/routes',
      '/ko/routes/hoi-an-to-hue-ko',
      '/zh/routes',
      '/ja/routes',
      '/fr/routes/hoi-an-a-hue',
    ]);
  });

  test('AC28 has the links of a route page in the first render, while the list is closed', () => {
    navigation.pathname = '/routes/hoi-an-to-hue';
    const routeSlugs: RouteSlugMap = {
      'hoi-an-to-hue': { en: 'hoi-an-to-hue', ko: 'hoi-an-to-hue' },
    };
    renderWithProviders(<LanguageSwitcher routeSlugs={routeSlugs} />, { locale: 'en' });

    const rows = screen.getAllByRole('link', { hidden: true });
    expect(rows.map((link) => link.getAttribute('href'))).toEqual([
      '/en/routes/hoi-an-to-hue',
      '/vi/routes',
      '/ko/routes/hoi-an-to-hue',
      '/zh/routes',
      '/ja/routes',
      '/fr/routes',
    ]);
  });

  test('AC28 keeps the query of the page on the links of a route page', async () => {
    navigation.pathname = '/routes/hoi-an-to-hue';
    stubLocation('?gclid=test-123');
    const routeSlugs: RouteSlugMap = {
      'hoi-an-to-hue': { en: 'hoi-an-to-hue', ko: 'hoi-an-to-hue' },
    };
    const { user } = renderWithProviders(<LanguageSwitcher routeSlugs={routeSlugs} />, {
      locale: 'en',
    });

    const list = await openList(user);

    expect(within(list).getByRole('link', { name: /한국어/ })).toHaveAttribute(
      'href',
      '/ko/routes/hoi-an-to-hue?gclid=test-123',
    );
    expect(within(list).getByRole('link', { name: /Tiếng Việt/ })).toHaveAttribute(
      'href',
      '/vi/routes?gclid=test-123',
    );
  });

  test('AC28 links a route page to the route list of every language when the web has no route of the language', async () => {
    navigation.pathname = '/routes/hoi-an-to-hue';
    const { user } = renderWithProviders(<LanguageSwitcher />, { locale: 'en' });

    const list = await openList(user);

    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/en/routes', '/vi/routes', '/ko/routes', '/zh/routes', '/ja/routes', '/fr/routes']);
  });
});
