import { describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { CarsPage, type CarsPageProps } from '~/features/fleet/components/cars-page';
import { openChooser } from '~/lib/chat/chooser';
import { type RouteListResponse, type RouteSummary } from '~/lib/routes/route-schema';
import { DEMO_AN, DEMO_BINH } from '~/testing/drivers';
import { renderWithProviders, screen, within } from '~/testing/render';
import { carOf, COMPLETE_CAR, EMPTY_CAR } from '~/testing/vehicle-types';

// Epic PCAR-154, Story PCAR-179. The page of the cars (USR-FLT01): its head with the jump buttons (AC1), a block per
// vehicle type in the order of the api (AC1), the lowest price of each (AC2), the message of each button (AC4), and the
// call to action with the channels that show (AC5).

vi.mock('~/lib/chat/chooser', () => ({ openChooser: vi.fn().mockResolvedValue(undefined) }));
vi.mock('~/i18n/navigation', async () => {
  const { useLocale } = await import('next-intl');
  return {
    getPathname: ({ href, locale }: { href: string; locale: string }) => `/${locale}${href}`,
    Link: ({ href, ...props }: { href: string }) => (
      <a href={`/${useLocale()}${href === '/' ? '' : href}`} {...props} />
    ),
  };
});

function routeWith(id: string, prices: RouteSummary['prices']): RouteSummary {
  const place = { id, name: id, nameEn: id, isAirport: false };
  return {
    id,
    slug: id,
    name: id,
    origin: place,
    destination: place,
    distanceKm: 30,
    durationMinutes: 45,
    prices,
    coverImage: null,
    alternates: [],
  };
}

const ROUTES: RouteListResponse = {
  locale: 'en',
  vndPerUsd: 26_000,
  localesWithRoutes: ['en'],
  routes: [
    routeWith('a', [
      { vehicleType: 'seat-4', vnd: 1_200_000 },
      { vehicleType: 'seat-7', vnd: 1_500_000 },
    ]),
    routeWith('b', [{ vehicleType: 'seat-4', vnd: 450_000 }]),
  ],
};

const PROPS: CarsPageProps = {
  settings: {
    brandName: 'Lantern Drivers',
    openingMessages: {
      en: 'Hello {brand}, a private car please.',
      vi: 'Xin chào {brand}, tôi muốn đặt xe riêng.',
    },
    contactChannels: { whatsapp: '84905550100', zalo: '84905550101' },
  },
  vehicleTypes: [COMPLETE_CAR, carOf({ code: 'seat-7', passengers: 6 })],
  routeList: ROUTES,
  drivers: [DEMO_AN, DEMO_BINH],
};

const renderPage = (changes: Partial<CarsPageProps> = {}, locale: Locale = 'en') =>
  renderWithProviders(<CarsPage {...PROPS} {...changes} />, { locale });
const textOf = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('<CarsPage />', () => {
  it('AC1 has the breadcrumb, the one H1 and the lead', () => {
    renderPage();

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/en');
    expect(within(breadcrumb).getByText('Our cars')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '4-seat and 7-seat cars with driver',
    );
    expect(
      screen.getByText(
        'Our 4- and 7-seat cars with driver are private and clean. Pick the size; the price is per car, not per person.',
      ),
    ).toBeInTheDocument();
  });

  it('AC1 has a jump button to the block of each vehicle type', () => {
    renderPage();

    const links = within(screen.getByRole('navigation', { name: 'Car types' })).getAllByRole(
      'link',
    );
    expect(links.map((link) => [textOf(link), link.getAttribute('href')])).toEqual([
      ['4-seat car', '#seat-4'],
      ['7-seat car', '#seat-7'],
    ]);
    for (const code of ['seat-4', 'seat-7']) {
      expect(document.getElementById(code)).toBeInTheDocument();
    }
  });

  it('AC1 has a block per vehicle type in the order of the api, the first photo loaded first', () => {
    renderPage({ vehicleTypes: [carOf({ code: 'seat-7' }), COMPLETE_CAR] });

    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['7-seat car', '4-seat car', 'Meet the drivers', 'Not sure which car?']);
    expect(screen.getAllByRole('img').map((image) => image.getAttribute('loading'))).toEqual([
      'eager',
      'lazy',
    ]);
  });

  it('AC2 has the lowest price of each vehicle type among the routes', () => {
    renderPage();

    expect(screen.getAllByText(/VND/).map(textOf)).toEqual(['450,000 VND', '1,500,000 VND']);
  });

  it('AC2 has no price while the web has never read the routes', () => {
    renderPage({ routeList: null });

    expect(screen.queryByText(/VND/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('AC4 gives each button the message of its car, in the language of the page', async () => {
    const { user } = renderPage({}, 'vi');

    await user.click(screen.getByRole('button', { name: 'Hỏi xe này: Xe 4 chỗ' }));

    expect(vi.mocked(openChooser).mock.lastCall?.[0]).toMatchObject({
      location: 'cars_ask',
      message:
        'Xin chào Lantern Drivers, tôi muốn đặt xe riêng.\n• Loại xe: Xe 4 chỗ\nPrivate car request: 4-seat car.',
    });
  });

  it('AC5 has the band of the drivers before the call to action, and none when no driver shows', () => {
    const { unmount } = renderPage();
    expect(
      within(screen.getByRole('region', { name: 'Meet the drivers' })).getByRole('link'),
    ).toHaveAttribute('href', '/en/drivers');
    unmount();

    renderPage({ drivers: [] });
    expect(screen.queryByText('Meet the drivers')).not.toBeInTheDocument();
  });

  it('AC5 ends with the call to action, its channels opening with the message of the site alone', () => {
    renderPage();

    const band = screen.getByRole('region', { name: 'Not sure which car?' });
    expect(band).toHaveTextContent(
      'Tell us how many people and suitcases; we pick the car for you.',
    );
    expect(within(band).getByRole('link', { name: /WhatsApp/ })).toHaveAttribute(
      'href',
      `https://wa.me/84905550100?text=${encodeURIComponent('Hello Lantern Drivers, a private car please.')}`,
    );
    expect(within(band).getAllByRole('link')).toHaveLength(2);
  });

  it('AC5 has neither the call to action nor the buttons of the cars when no channel shows', () => {
    renderPage({ settings: { ...PROPS.settings, contactChannels: {} } });

    expect(screen.queryByRole('region', { name: 'Not sure which car?' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('AC3 still has a block for a vehicle type the admin has not filled in', () => {
    renderPage({ vehicleTypes: [COMPLETE_CAR, EMPTY_CAR] });

    expect(screen.getByRole('region', { name: '7-seat car' })).toHaveTextContent('6 passengers');
  });
});
