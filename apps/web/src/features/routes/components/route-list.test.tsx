import { describe, expect, it, vi } from 'vitest';

import { ROUTE_CARD_SIZES, RouteList } from '~/features/routes/components/route-list';
import { trackLead } from '~/lib/analytics/lead';
import { type RouteSummary } from '~/lib/routes/route-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52. The cards of the route list (USR-ROUT01.5), one per visible route in the order of the admin (AC13), or
// the state with no route (USR-ROUT01.12): a heading, a line of text and the chat buttons of the configuration (AC14).

// The chat buttons send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const CHANNELS = buildContactLinks({ whatsapp: '15555550100', zalo: '84901234567' });

/** A visible route between two places of the dev seed, in English. */
function route(slug: string, from: string, to: string): RouteSummary {
  return {
    id: `id-${slug}`,
    slug,
    name: `${from} to ${to}`,
    origin: { id: `p-${from}`, name: from, nameEn: from, isAirport: false },
    destination: { id: `p-${to}`, name: to, nameEn: to, isAirport: false },
    distanceKm: 30,
    durationMinutes: 60,
    prices: [{ vehicleType: 'seat-4', vnd: 400_000 }],
    coverImage: { key: '5eed0000000000000000000000000001', width: 1280, height: 854 },
    alternates: [{ locale: 'en', slug }],
  };
}

const ROUTES = [
  route('da-nang-to-hoi-an', 'Da Nang', 'Hoi An'),
  route('hue-to-hoi-an', 'Hue', 'Hoi An'),
  route('hoi-an-to-da-nang', 'Hoi An', 'Da Nang'),
  route('da-nang-to-hue', 'Da Nang', 'Hue'),
];

describe('<RouteList /> with routes', () => {
  it('AC13 has one card per route, in the order of the admin, each named by its H2', () => {
    renderWithProviders(
      <>
        <h1 id="routes-title">Private car routes across Central Vietnam</h1>
        <RouteList
          routes={ROUTES}
          vndPerUsd={26_000}
          contactLinks={CHANNELS}
          labelledBy="routes-title"
        />
      </>,
    );

    const list = screen.getByRole('list', { name: 'Private car routes across Central Vietnam' });

    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => within(item).getByRole('heading', { level: 2 }).textContent),
    ).toEqual(['Da Nang → Hoi An', 'Hue → Hoi An', 'Hoi An → Da Nang', 'Da Nang → Hue']);
  });

  it('NFR5 loads the image of the first card first, of the second at once, and of every other one lazily', () => {
    const { container } = renderWithProviders(
      <RouteList routes={ROUTES} vndPerUsd={26_000} contactLinks={CHANNELS} labelledBy="t" />,
    );

    const images = Array.from(container.querySelectorAll('img'));

    expect(images.map((image) => image.getAttribute('fetchpriority'))).toEqual([
      'high',
      null,
      null,
      null,
    ]);
    expect(images.map((image) => image.getAttribute('loading'))).toEqual([
      'eager',
      'eager',
      'lazy',
      'lazy',
    ]);
  });

  it('NFR5 sizes the images of the cards to the columns of the grid', () => {
    const { container } = renderWithProviders(
      <RouteList routes={ROUTES} vndPerUsd={26_000} contactLinks={CHANNELS} labelledBy="t" />,
    );

    for (const image of Array.from(container.querySelectorAll('img'))) {
      expect(image).toHaveAttribute('sizes', ROUTE_CARD_SIZES);
    }
  });

  it('AC14 has no "No routes yet" when there are routes', () => {
    renderWithProviders(
      <RouteList routes={ROUTES} vndPerUsd={26_000} contactLinks={CHANNELS} labelledBy="t" />,
    );

    expect(screen.queryByText('No routes yet')).toBeNull();
  });
});

describe('<RouteList /> with no route', () => {
  it('AC14 says there is no route yet, under an H2', () => {
    renderWithProviders(
      <RouteList routes={[]} vndPerUsd={26_000} contactLinks={CHANNELS} labelledBy="t" />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'No routes yet' })).toBeInTheDocument();
    expect(
      screen.getByText('Routes are coming soon. Message us with your trip.'),
    ).toBeInTheDocument();
  });

  it('AC14 says it in the language of the page', () => {
    renderWithProviders(
      <RouteList routes={[]} vndPerUsd={26_000} contactLinks={CHANNELS} labelledBy="t" />,
      { locale: 'vi' },
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'Chưa có tuyến nào' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Các tuyến sẽ sớm có. Hãy nhắn cho chúng tôi chuyến đi của bạn.'),
    ).toBeInTheDocument();
  });

  it('AC14 has the chat buttons of the configuration, opening each channel with no message written in advance', () => {
    renderWithProviders(
      <RouteList routes={[]} vndPerUsd={26_000} contactLinks={CHANNELS} labelledBy="t" />,
    );

    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Zalo', 'https://zalo.me/84901234567'],
    ]);
  });

  it('sends generate_lead with lead_location routes_empty when a chat button is clicked', () => {
    renderWithProviders(
      <RouteList routes={[]} vndPerUsd={26_000} contactLinks={CHANNELS} labelledBy="t" />,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Zalo' }));

    expect(trackLead).toHaveBeenCalledWith('zalo', 'routes_empty');
  });

  it('has the text alone, and no empty list, when no channel has a value', () => {
    renderWithProviders(
      <RouteList routes={[]} vndPerUsd={26_000} contactLinks={[]} labelledBy="t" />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'No routes yet' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
