import { beforeEach, describe, expect, it, vi } from 'vitest';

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
// (AC10), so the hero stays as it was before the Epic.

vi.mock('~/lib/site-settings/get-site-settings', () => ({ getSiteSettings: vi.fn() }));
vi.mock('~/lib/routes/get-route-list', () => ({ getRouteList: vi.fn() }));

const settings = (whatsapp?: string): SiteSettings => ({
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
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

  it.each([
    ['has no value', undefined],
    ['holds no E.164 number', '+84 905 123 456'],
  ])('AC10 renders nothing when WhatsApp %s', async (_case, whatsapp) => {
    vi.mocked(getSiteSettings).mockResolvedValue(settings(whatsapp));

    expect(await MessageBar({ locale: 'en' })).toBeNull();
  });
});
