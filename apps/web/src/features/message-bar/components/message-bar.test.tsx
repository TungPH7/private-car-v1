import { type Messages } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { siteDefaults } from '~/config/site-defaults';
import { MessageBar } from '~/features/message-bar/components/message-bar';
import { getRouteList } from '~/lib/routes/get-route-list';
import {
  type PlaceRef,
  type RouteListResponse,
  type RouteSummary,
} from '~/lib/routes/route-schema';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';
import { type SiteSettings } from '~/lib/site-settings/site-settings-schema';
import { renderWithProviders, screen } from '~/testing/render';

// The server part of the message bar (Epic PCAR-52, Story PCAR-76; USR-HOME01.22): it reads the WhatsApp channel of
// the configuration and the visible routes of the language, and renders nothing when WhatsApp has no valid number
// (AC10), so the hero stays as it was before the Epic. With Story PCAR-77 it gives the form the brand of the
// configuration, the places with their English names, and, on every page but /en, the English summary line (AC2, AC3).

vi.mock('~/lib/site-settings/get-site-settings', () => ({ getSiteSettings: vi.fn() }));
vi.mock('~/lib/routes/get-route-list', () => ({ getRouteList: vi.fn() }));
// The messages of the request, which next-intl reads in a server component only: the real file of the language.
vi.mock('next-intl/server', () => ({
  getMessages: ({ locale }: { locale: Locale }) =>
    import(`../../../../messages/${locale}.json`).then(
      (file: { default: Messages }) => file.default,
    ),
}));

const settings = (whatsapp?: string): SiteSettings => ({
  ...siteDefaults,
  // The forms write a message of their own: the opening message never goes into their link (AC14 of PCAR-152).
  openingMessages: { en: 'Hello {brand}.', vi: 'Xin chào {brand}.' },
  contactChannels: whatsapp === undefined ? { zalo: '84905123456' } : { whatsapp },
});

const place = (id: string, name: string): PlaceRef => ({
  id,
  name,
  nameEn: name,
  isAirport: false,
});

const route = (origin: PlaceRef, destination: PlaceRef): RouteSummary => ({
  id: `${origin.id}-${destination.id}`,
  slug: `${origin.id}-to-${destination.id}`,
  name: `${origin.name} → ${destination.name}`,
  origin,
  destination,
  distanceKm: 30,
  durationMinutes: 45,
  prices: [{ vehicleType: 'seat-4', vnd: 400_000 }],
  coverImage: null,
  alternates: [],
});

const routeList = (routes: RouteSummary[]): RouteListResponse => ({
  locale: 'en',
  vndPerUsd: null,
  localesWithRoutes: routes.length > 0 ? ['en'] : [],
  routes,
});

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.mocked(getSiteSettings).mockResolvedValue(settings('15555550100'));
  vi.mocked(getRouteList).mockResolvedValue(
    routeList([route(place('hue', 'Hue'), place('ha', 'Hoi An'))]),
  );
});

/** Renders what the server component gives, as the page does. */
async function renderBar(locale: 'en' | 'vi' = 'en') {
  const element = await MessageBar({ locale });
  return renderWithProviders(<>{element}</>, { locale });
}

describe('<MessageBar />', () => {
  it('AC1 renders the bar with the WhatsApp link of the configuration', async () => {
    await renderBar();

    expect(
      screen.getByRole('form', { name: 'Book a private car on WhatsApp' }),
    ).toBeInTheDocument();
  });

  it('AC4 suggests the places of the visible routes of the language of the page', async () => {
    const { container } = await renderBar('vi');

    expect(getRouteList).toHaveBeenCalledWith('vi');
    expect(
      Array.from(container.querySelectorAll('datalist option')).map((option) =>
        option.getAttribute('value'),
      ),
    ).toEqual(['Hue', 'Hoi An']);
  });

  it('AC4 still shows the bar, with no suggestion, when the language has no route or the api never answered', async () => {
    vi.mocked(getRouteList).mockResolvedValue(null);
    const { container } = await renderBar();

    expect(screen.getByRole('form')).toBeInTheDocument();
    expect(container.querySelectorAll('datalist option')).toHaveLength(0);
  });

  it('AC2 writes the brand of the configuration and the English summary on /vi', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    vi.mocked(getRouteList).mockResolvedValue(
      routeList([
        route(
          { id: 'hue', name: 'Huế', nameEn: 'Hue', isAirport: false },
          { id: 'ha', name: 'Hội An', nameEn: 'Hoi An', isAirport: false },
        ),
      ]),
    );
    const { user } = await renderBar('vi');
    await user.type(screen.getByRole('combobox', { name: 'Từ' }), 'Huế');
    await user.type(screen.getByRole('combobox', { name: 'Đến' }), 'Hội An');

    await user.click(screen.getByRole('button', { name: /Nhắn WhatsApp/ }));

    const text = new URL(String(open.mock.calls[0]?.[0])).searchParams.get('text') ?? '';
    expect(text.split('\n')[0]).toBe('Xin chào Lantern Drivers, tôi muốn đặt xe riêng:');
    expect(text.split('\n').at(-1)).toBe('Private car request: Hue → Hoi An, 2 passengers.');
  });

  it('AC3 gives no summary line on /en', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { user } = await renderBar('en');

    await user.click(screen.getByRole('button', { name: /Message on WhatsApp/ }));

    const text = new URL(String(open.mock.calls[0]?.[0])).searchParams.get('text') ?? '';
    expect(text.split('\n').at(-1)).toBe('• Passengers: 2');
    expect(text).not.toContain('Private car request');
  });

  it.each([
    ['has no value', undefined],
    ['holds no E.164 number', '+84 905 123 456'],
  ])('AC10 renders nothing when WhatsApp %s', async (_case, whatsapp) => {
    vi.mocked(getSiteSettings).mockResolvedValue(settings(whatsapp));

    expect(await MessageBar({ locale: 'en' })).toBeNull();
  });
});
