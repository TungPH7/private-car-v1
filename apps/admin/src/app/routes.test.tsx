import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { routes } from '@/app/routes';
import { clearTokens, getAccessToken, setTokens } from '@/lib/auth/token-storage';
import {
  BRAND_ADMIN_PROFILE,
  CITY_TOUR_ID,
  DA_NANG_AIRPORT_ID,
  EXCHANGE_RATE_ADMIN_PROFILE,
  FLEET_ADMIN_PROFILE,
  INFO_PAGE_ADMIN_PROFILE,
  PLACE_ADMIN_PROFILE,
  ROUTE_ADMIN_PROFILE,
  HOURLY_HIRE_ADMIN_PROFILE,
  TOUR_ADMIN_PROFILE,
} from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { act, renderWithRouter, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The route table of the admin: `/` opens the Holiday theme page (ADM-SET01), the sign-in page stands alone
// (ADM-AUTH01), and inside the frame the Not found page (ADM-ERR01) answers every other path, the old paths of the
// sample pages of the template included (AC10), next to the No access page (ADM-ERR02).

const OLD_PATHS = [
  '/products',
  '/products/0193c1f4-7b9a-7a3c-8d2e-aa1c98dead01',
  '/admin',
  '/admin/products/0193c1f4-7b9a-7a3c-8d2e-aa1c98dead01/edit',
  '/about',
  '/profile',
];

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return { router, ...renderWithRouter(router) };
}

function signedIn() {
  setTokens({ accessToken: 'a', refreshToken: 'r' });
}

function sidebar() {
  // The sidebar is there twice: in the page, and in the closed drawer of the mobile layout.
  const [inPage] = screen.getAllByRole('complementary', { name: 'Admin navigation' });
  if (!inPage) throw new Error('no sidebar');
  return inPage;
}

describe('routes of the admin', () => {
  afterEach(() => {
    clearTokens();
  });

  it('sends / to the Holiday theme page, whose title is the one H1', async () => {
    signedIn();

    const { router } = renderAt('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Holiday theme' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings/holiday-theme');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('renders the shell at / at once, so the first paint is never empty', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    renderAt('/');

    expect(sidebar()).toBeVisible();
    expect(warn).not.toHaveBeenCalled();
  });

  it.each(['/login', '/settings/holiday-theme', '/access-denied'])(
    'paints %s at once, with no warning, while the chunk of its page loads',
    async (path) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      signedIn();

      renderAt(path);

      // Something stands in the place of the page from the first paint: never an empty page.
      expect(screen.getAllByRole('status').some((status) => status.textContent !== '')).toBe(true);
      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it('asks a visitor who is not signed in to sign in before the Holiday theme page', async () => {
    const { router } = renderAt('/settings/holiday-theme');

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  describe('the sign-in page (ADM-AUTH01)', () => {
    it('stands alone, without the frame of the admin', async () => {
      renderAt('/login');

      expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
      expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
      expect(screen.queryByRole('banner')).not.toBeInTheDocument();
      expect(screen.getByRole('main')).toBeInTheDocument();
    });

    it('shows the brand of the site settings and the line under it, not as a link (ADM-AUTH01.1)', async () => {
      renderAt('/login');

      expect(await screen.findByText('Lantern Drivers')).toBeInTheDocument();
      expect(screen.getByText('Content admin')).toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('has the email, the password, the button and the language control (ADM-AUTH01.3–.7)', async () => {
      renderAt('/login');

      expect(await screen.findByLabelText('Email')).toHaveAttribute('type', 'email');
      expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
      expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute('type', 'submit');
      expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
    });

    it('signs in and opens the Holiday theme page', async () => {
      const { router, user } = renderAt('/login');

      await user.type(await screen.findByLabelText('Email'), 'admin@example.com');
      await user.type(screen.getByLabelText('Password'), 'secret');
      await user.click(screen.getByRole('button', { name: 'Sign in' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Holiday theme' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/settings/holiday-theme');
    });

    it('says the email or password is wrong when the api refuses them', async () => {
      server.use(
        http.post('*/v1/auth/tokens', () =>
          HttpResponse.json({ status: 401, code: 'AUTH_INVALID_CREDENTIALS' }, { status: 401 }),
        ),
      );
      const { router, user } = renderAt('/login');

      await user.type(await screen.findByLabelText('Email'), 'admin@example.com');
      await user.type(screen.getByLabelText('Password'), 'wrong');
      await user.click(screen.getByRole('button', { name: 'Sign in' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The email or password is not correct.',
      );
      expect(router.state.location.pathname).toBe('/login');
    });
  });

  describe('the Not found page (ADM-ERR01, AC10)', () => {
    it.each(OLD_PATHS)('answers %s, an old path of a sample page, in the frame', async (path) => {
      signedIn();

      renderAt(path);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText('This page is not in the admin, or it has been removed.'),
      ).toBeVisible();
      expect(sidebar()).toBeVisible();
    });

    it('leads back to the start page of the admin', async () => {
      signedIn();
      const { router, user } = renderAt('/products');

      const back = await screen.findByRole('link', { name: 'Back to start' });
      expect(back).toHaveAttribute('href', '/');
      await user.click(back);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Holiday theme' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/settings/holiday-theme');
    });

    it('marks no item of the navigation as the page in view', async () => {
      signedIn();
      renderAt('/about');

      await screen.findByRole('heading', { level: 1, name: 'Page not found' });
      const links = within(sidebar()).getAllByRole('link');
      for (const link of links) expect(link).not.toHaveAttribute('aria-current');
    });

    it('names the page on the top bar of the mobile layout (ADM-ERR01.2)', async () => {
      signedIn();
      renderAt('/profile');

      await screen.findByRole('heading', { level: 1, name: 'Page not found' });
      expect(within(screen.getByRole('banner')).getByText('Page not found')).toBeInTheDocument();
    });

    it('speaks Vietnamese', async () => {
      await testI18n.changeLanguage('vi');
      signedIn();

      renderAt('/admin');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(screen.getByText('Trang này không có trong admin, hoặc đã bị gỡ.')).toBeVisible();
      expect(screen.getByRole('link', { name: 'Về trang đầu' })).toBeInTheDocument();
    });

    it('asks a visitor who is not signed in to sign in first', async () => {
      const { router } = renderAt('/products');

      expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/login');
    });
  });

  it('AC10 leaves only the pages that exist in the navigation', async () => {
    signedIn();
    renderAt('/settings/holiday-theme');

    await screen.findByRole('heading', { level: 1, name: 'Holiday theme' });
    const links = within(within(sidebar()).getByRole('navigation')).getAllByRole('link');
    const hrefs = links.map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['/settings/holiday-theme']);
  });

  describe('the Routes page (ADM-ROUT01)', () => {
    function managesRoutes() {
      server.use(http.get('*/v1/users/me', () => HttpResponse.json(ROUTE_ADMIN_PROFILE)));
    }

    it('opens at /routes for an account that manages the routes, with its title and its list', async () => {
      signedIn();
      managesRoutes();

      renderAt('/routes');

      expect(await screen.findByRole('heading', { level: 1, name: 'Routes' })).toBeInTheDocument();
      expect(await screen.findByRole('list', { name: 'Route list' })).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByText('Routes')).toBeInTheDocument();
    });

    it('AC38 leads the Content group with Routes, marked as the page in view, above the Settings group', async () => {
      signedIn();
      managesRoutes();

      renderAt('/routes');

      await screen.findByRole('heading', { level: 1, name: 'Routes' });
      const navigation = within(sidebar()).getByRole('navigation');
      expect(
        within(navigation)
          .getAllByRole('group')
          .map((group) => group.textContent),
      ).toEqual(['ContentRoutes', 'SettingsHoliday theme']);
      expect(within(navigation).getByRole('link', { name: 'Routes' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('sends an account that does not manage the routes to the No access page', async () => {
      signedIn();

      const { router } = renderAt('/routes');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/access-denied');
    });
  });

  describe('the Day trips page (ADM-TRIP01)', () => {
    function managesTours() {
      server.use(http.get('*/v1/users/me', () => HttpResponse.json(TOUR_ADMIN_PROFILE)));
    }

    it('AC14 opens at /day-trips for an account that manages the tours, with its title and its list', async () => {
      signedIn();
      managesTours();

      renderAt('/day-trips');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Day trips' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Manage the day trips, their prices and their order on the web. A hidden day trip is not on the web in any language.',
        ),
      ).toBeInTheDocument();
      expect(await screen.findByRole('list', { name: 'Day trip list' })).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByText('Day trips')).toBeInTheDocument();
    });

    it('AC14 lists Day trips in the Content group, marked as the page in view', async () => {
      signedIn();
      managesTours();

      renderAt('/day-trips');

      await screen.findByRole('heading', { level: 1, name: 'Day trips' });
      const navigation = within(sidebar()).getByRole('navigation');
      expect(within(navigation).getByRole('group', { name: 'Content' })).toHaveTextContent(
        'Day trips',
      );
      expect(within(navigation).getByRole('link', { name: 'Day trips' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('AC15 opens the form of a new tour from "Add day trip", and that of a saved tour at its own URL', async () => {
      signedIn();
      managesTours();

      const { router } = renderAt('/day-trips');
      expect(await screen.findByRole('link', { name: 'Add day trip' })).toHaveAttribute(
        'href',
        '/day-trips/new',
      );
      await act(() => router.navigate('/day-trips/new'));
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Add day trip' }),
      ).toBeInTheDocument();
      await act(() => router.navigate(`/day-trips/${CITY_TOUR_ID}`));

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'Edit day trip: Hue City Tour – 3 Sites',
        }),
      ).toBeInTheDocument();
    });

    it('AC18 sends an account that does not manage the tours to the No access page', async () => {
      signedIn();

      const { router } = renderAt('/day-trips');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/access-denied');
    });
  });

  describe('the Hourly car hire page (ADM-TRIP03)', () => {
    it('AC19 opens at /hourly-car-hire for an account that manages the packages, marked in the Content group', async () => {
      signedIn();
      server.use(http.get('*/v1/users/me', () => HttpResponse.json(HOURLY_HIRE_ADMIN_PROFILE)));

      renderAt('/hourly-car-hire');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Hourly car hire' }),
      ).toBeInTheDocument();
      expect(await screen.findByRole('list', { name: 'Packages' })).toBeInTheDocument();
      const content = within(sidebar()).getByRole('group', { name: 'Content' });
      expect(within(content).getByRole('link', { name: 'Hourly car hire' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(within(screen.getByRole('banner')).getByText('Hourly car hire')).toBeInTheDocument();
    });

    it('AC18 sends an account that does not manage the packages to the No access page', async () => {
      signedIn();

      const { router } = renderAt('/hourly-car-hire');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/access-denied');
    });
  });

  describe('the Exchange rate page (ADM-SET02)', () => {
    function managesExchangeRate() {
      server.use(http.get('*/v1/users/me', () => HttpResponse.json(EXCHANGE_RATE_ADMIN_PROFILE)));
    }

    it('opens at /settings/exchange-rate for an account that manages the rate, with its title and its card', async () => {
      signedIn();
      managesExchangeRate();

      renderAt('/settings/exchange-rate');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Exchange rate' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Set the USD exchange rate so the web shows an approximate dollar price next to the VND price. The web calls no exchange rate API; you update it here.',
        ),
      ).toBeInTheDocument();
      expect(await screen.findByRole('region', { name: 'USD exchange rate' })).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByText('Exchange rate')).toBeInTheDocument();
    });

    it('AC38 adds Exchange rate under Holiday theme in the Settings group, marked as the page in view', async () => {
      signedIn();
      managesExchangeRate();

      renderAt('/settings/exchange-rate');

      await screen.findByRole('heading', { level: 1, name: 'Exchange rate' });
      const navigation = within(sidebar()).getByRole('navigation');
      expect(
        within(navigation)
          .getAllByRole('group')
          .map((group) => group.textContent),
      ).toEqual(['SettingsHoliday themeExchange rate']);
      expect(within(navigation).getByRole('link', { name: 'Exchange rate' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('sends an account that does not manage the rate to the No access page', async () => {
      signedIn();

      const { router } = renderAt('/settings/exchange-rate');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/access-denied');
    });
  });

  describe('the Brand page (ADM-SET04)', () => {
    it('AC26 opens at /settings/brand from the Settings group, for an account that manages the settings of the site', async () => {
      signedIn();
      server.use(http.get('*/v1/users/me', () => HttpResponse.json(BRAND_ADMIN_PROFILE)));

      renderAt('/settings/brand');

      // The first test to load the chunk of this page: longer than the default second on a busy machine.
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Brand' }, { timeout: 5_000 }),
      ).toBeInTheDocument();
      expect(await screen.findByRole('textbox', { name: 'Brand name' })).toBeInTheDocument();
      const navigation = within(sidebar()).getByRole('navigation');
      expect(within(navigation).getByRole('link', { name: 'Brand' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('AC30 sends an account that does not manage them to the No access page', async () => {
      signedIn();

      const { router } = renderAt('/settings/brand');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/access-denied');
    });
  });

  describe('the Fleet pages (ADM-FLT01 to ADM-FLT04)', () => {
    it.each([
      ['/fleet', 'Fleet'],
      ['/fleet/cars/seat-4', '4-seat car'],
      ['/fleet/drivers', 'Fleet'],
      ['/fleet/drivers/new', 'Add a driver'],
    ])(
      'AC12 opens %s from the Content group, for an account that manages the fleet',
      async (path, title) => {
        signedIn();
        server.use(http.get('*/v1/users/me', () => HttpResponse.json(FLEET_ADMIN_PROFILE)));

        renderAt(path);

        // The first test to load the chunk of this page: longer than the default second on a busy machine.
        expect(
          await screen.findByRole('heading', { level: 1, name: title }, { timeout: 5_000 }),
        ).toBeInTheDocument();
        expect(within(sidebar()).getByRole('link', { name: 'Fleet' })).toHaveAttribute(
          'aria-current',
          path === '/fleet' ? 'page' : 'true',
        );
        expect(within(screen.getByRole('banner')).getByText('Fleet')).toBeInTheDocument();
      },
    );

    it.each(['/fleet', '/fleet/cars/seat-4', '/fleet/drivers', '/fleet/drivers/new'])(
      'AC20 sends an account that does not manage it from %s to the No access page',
      async (path) => {
        signedIn();

        const { router } = renderAt(path);

        expect(
          await screen.findByRole('heading', { level: 1, name: 'No access' }),
        ).toBeInTheDocument();
        expect(router.state.location.pathname).toBe('/access-denied');
      },
    );
  });

  describe('the FAQ page (ADM-INFO03)', () => {
    it('AC20 opens the FAQ, a tab of the Information pages, and names itself on a phone', async () => {
      signedIn();
      server.use(http.get('*/v1/users/me', () => HttpResponse.json(INFO_PAGE_ADMIN_PROFILE)));

      renderAt('/pages/faq');

      expect(await screen.findByRole('list', { name: 'Questions' })).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByText('FAQ')).toBeInTheDocument();
      expect(within(sidebar()).getByRole('link', { name: 'Information pages' })).toHaveAttribute(
        'aria-current',
        'true',
      );
    });

    it('AC30 opens the No access page for an account without the right', async () => {
      signedIn();

      renderAt('/pages/faq');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
    });
  });

  describe('the Contact channels page (ADM-SET03)', () => {
    it('AC22 opens at /settings/contact-channels from the Settings group, for an account that manages the settings of the site', async () => {
      signedIn();
      server.use(http.get('*/v1/users/me', () => HttpResponse.json(BRAND_ADMIN_PROFILE)));

      renderAt('/settings/contact-channels');

      // The first test to load the chunk of this page: longer than the default second on a busy machine.
      expect(
        await screen.findByRole(
          'heading',
          { level: 1, name: 'Contact channels' },
          { timeout: 5_000 },
        ),
      ).toBeInTheDocument();
      expect(await screen.findByRole('switch', { name: 'Turn on WhatsApp' })).toBeInTheDocument();
      const navigation = within(sidebar()).getByRole('navigation');
      expect(within(navigation).getByRole('link', { name: 'Contact channels' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('AC30 sends an account that does not manage them to the No access page', async () => {
      signedIn();

      const { router } = renderAt('/settings/contact-channels');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/access-denied');
    });
  });

  describe('the Places page (ADM-ROUT03) and the form of a place (ADM-ROUT04)', () => {
    function managesPlaces() {
      server.use(http.get('*/v1/users/me', () => HttpResponse.json(PLACE_ADMIN_PROFILE)));
    }

    it('AC35 opens at /places for an account that manages the places, with its title, Add place and its list', async () => {
      signedIn();
      managesPlaces();

      renderAt('/places');

      expect(await screen.findByRole('heading', { level: 1, name: 'Places' })).toBeInTheDocument();
      expect(
        screen.getByText(
          'Cities, airports and sights used by the routes. Enter each place once, in all 6 languages.',
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Add place' })).toHaveAttribute(
        'href',
        '/places/new',
      );
      expect(await screen.findByRole('list', { name: 'Place list' })).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByText('Places')).toBeInTheDocument();
    });

    it('AC38 lists Places in the Content group, marked as the page in view', async () => {
      signedIn();
      managesPlaces();

      renderAt('/places');

      await screen.findByRole('heading', { level: 1, name: 'Places' });
      const navigation = within(sidebar()).getByRole('navigation');
      expect(within(navigation).getByRole('group', { name: 'Content' })).toHaveTextContent(
        'Places',
      );
      expect(within(navigation).getByRole('link', { name: 'Places' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('opens the empty form of a new place at /places/new, under the item Places', async () => {
      signedIn();
      managesPlaces();

      renderAt('/places/new');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Add place' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Places', current: true })).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByText('Places')).toBeInTheDocument();
    });

    it('opens the form of a saved place at /places/:placeId, named in its title', async () => {
      signedIn();
      managesPlaces();

      renderAt(`/places/${DA_NANG_AIRPORT_ID}`);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Edit place: Da Nang Airport' }),
      ).toBeInTheDocument();
    });

    it('sends an account that does not manage the places to the No access page', async () => {
      signedIn();

      const { router } = renderAt('/places');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/access-denied');
    });
  });

  describe('the No access page (ADM-ERR02)', () => {
    it('says the account may not open the page, in the frame', async () => {
      signedIn();

      renderAt('/access-denied');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'No access' }),
      ).toBeInTheDocument();
      expect(screen.getByText('This account has no permission to open this page.')).toBeVisible();
      expect(sidebar()).toBeVisible();
      expect(within(screen.getByRole('banner')).getByText('No access')).toBeInTheDocument();
    });

    it('signs out and opens the sign-in page to sign in with another account', async () => {
      const revoked = vi.fn();
      server.use(
        http.post('*/v1/auth/revocations', () => {
          revoked();
          return new HttpResponse(null, { status: 204 });
        }),
      );
      signedIn();
      const { router, user } = renderAt('/access-denied');

      await user.click(await screen.findByRole('button', { name: 'Sign in with another account' }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/login');
      await waitFor(() => {
        expect(revoked).toHaveBeenCalledOnce();
      });
      expect(getAccessToken()).toBeNull();
    });
  });
});
