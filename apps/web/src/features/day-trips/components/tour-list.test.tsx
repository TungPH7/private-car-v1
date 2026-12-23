import { describe, expect, it, vi } from 'vitest';

import { TourList } from '~/features/day-trips/components/tour-list';
import { trackLead } from '~/lib/analytics/lead';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { type TourSummary } from '~/lib/tours/tour-schema';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-104. The list of day trips (USR-TRIP01.2–.5, .12, .13): the label, the one H1 and the description, then one
// card per visible tour in the order of the admin (AC1) and the call to action; or, with no visible tour, the state
// that says so, with the chat buttons of the configuration (AC2). With an hourly package, both have the link to the
// hourly car hire (USR-TRIP01.11, Story PCAR-118).

// The chat buttons send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const CHANNELS = buildContactLinks({ whatsapp: '15555550100', zalo: '84901234567' });

/** A visible tour of the dev seed, in English. */
function tour(slug: string, name: string, city: string): TourSummary {
  return {
    id: `id-${slug}`,
    slug,
    name,
    startPlace: { id: `p-${city}`, name: city },
    durationMinutes: 480,
    prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
    coverImage: { key: '5eed0000000000000000000000000601', width: 1280, height: 854 },
    alternates: [{ locale: 'en', slug }],
  };
}

const TOURS = [
  tour('hue-city-tour-3-sites', 'Hue City Tour – 3 Sites', 'Hue'),
  tour('hue-dmz-tour', 'DMZ Tour from Hue', 'Hue'),
  tour('hoi-an-my-son-tour', 'My Son Sanctuary Tour from Hoi An', 'Hoi An'),
  tour('da-nang-marble-mountains-tour', 'Marble Mountains Tour from Da Nang', 'Da Nang'),
];

describe('<TourList /> with tours', () => {
  it('AC1 has the label, the one H1 and the description of the SEO section of the SPEC', () => {
    renderWithProviders(
      <TourList tours={TOURS} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages />,
    );

    expect(screen.getByText('Day trips')).toHaveClass('ld-eyebrow');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Private day trips in Central Vietnam',
    );
    expect(
      screen.getByText(
        'Day trips from Hue, Da Nang and Hoi An with a local driver: a fixed price per car, in a 4-seat or 7-seat car. Choose a trip to see its itinerary and what the price includes.',
      ),
    ).toBeInTheDocument();
  });

  it('AC1 has the H1 in Vietnamese, "Tour riêng trong ngày ở miền Trung Việt Nam"', () => {
    renderWithProviders(
      <TourList tours={TOURS} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages />,
      {
        locale: 'vi',
      },
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Tour riêng trong ngày ở miền Trung Việt Nam',
    );
  });

  it('AC1 has one card per tour, in the order of the admin, in a list named by the H1', () => {
    renderWithProviders(
      <TourList tours={TOURS} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages />,
    );

    const list = screen.getByRole('list', { name: 'Private day trips in Central Vietnam' });

    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => within(item).getByRole('heading', { level: 2 }).textContent),
    ).toEqual(TOURS.map(({ name }) => name));
  });

  it('NFR5 loads the image of the first card first, the second at once and the others lazily', () => {
    renderWithProviders(
      <TourList tours={TOURS} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages />,
    );

    const images = screen
      .getByRole('list', { name: 'Private day trips in Central Vietnam' })
      .querySelectorAll('img');

    expect(images[0]).toHaveAttribute('fetchpriority', 'high');
    expect(images[1]).not.toHaveAttribute('fetchpriority');
    expect(images[1]).not.toHaveAttribute('loading', 'lazy');
    expect(images[2]).toHaveAttribute('loading', 'lazy');
    expect(images[3]).toHaveAttribute('loading', 'lazy');
  });

  it('has the call to action under the cards, whose buttons send day_trips_cta', () => {
    renderWithProviders(
      <TourList tours={TOURS} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages />,
    );

    const band = screen.getByRole('region', { name: "Can't find your day trip?" });
    expect(within(band).getByText('Message us with where you want to go.')).toBeInTheDocument();

    fireEvent.click(within(band).getByRole('link', { name: 'WhatsApp' }));

    expect(trackLead).toHaveBeenCalledWith('whatsapp', 'day_trips_cta');
  });

  it('has no call to action when no channel has a value', () => {
    renderWithProviders(
      <TourList tours={TOURS} vndPerUsd={26_000} contactLinks={[]} hasHourlyPackages={false} />,
    );

    expect(screen.queryByRole('region')).toBeNull();
  });
});

describe('<TourList /> with no tour', () => {
  it('AC2 says there is no day trip yet, with an H2 and a line of text, and no list of cards', () => {
    renderWithProviders(
      <TourList tours={[]} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages={false} />,
      {
        locale: 'vi',
      },
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Chưa có tour nào' })).toBeInTheDocument();
    expect(
      screen.getByText('Các tour sẽ sớm có. Hãy nhắn cho chúng tôi nơi bạn muốn đi.'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('AC2 has the chat buttons of the configuration, which send day_trips_empty, and no call to action', () => {
    renderWithProviders(
      <TourList tours={[]} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages={false} />,
    );

    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Zalo', 'https://zalo.me/84901234567'],
    ]);
    expect(screen.queryByRole('region')).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: 'Zalo' }));

    expect(trackLead).toHaveBeenCalledWith('zalo', 'day_trips_empty');
  });

  it('has the text alone, and no empty list, when no channel has a value', () => {
    renderWithProviders(
      <TourList tours={[]} vndPerUsd={26_000} contactLinks={[]} hasHourlyPackages={false} />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'No day trips yet' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });
});

describe('<TourList /> and the hourly car hire', () => {
  const NAME = 'Hourly car hire Hire a car with a driver and choose where to go';

  it('AC1 has the link to the hourly car hire between the cards and the call to action', () => {
    renderWithProviders(
      <TourList tours={TOURS} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages />,
    );

    const link = screen.getByRole('link', { name: NAME });

    expect(link).toHaveAttribute('href', '/en/hourly-car-hire');
    const order = Node.DOCUMENT_POSITION_FOLLOWING;
    const cards = screen.getByRole('list', { name: 'Private day trips in Central Vietnam' });
    const band = screen.getByRole('region', { name: "Can't find your day trip?" });
    expect(cards.compareDocumentPosition(link) & order).toBe(order);
    expect(link.compareDocumentPosition(band) & order).toBe(order);
  });

  it('AC2 has the link in the language of the page under the state with no tour', () => {
    renderWithProviders(
      <TourList tours={[]} vndPerUsd={26_000} contactLinks={CHANNELS} hasHourlyPackages />,
      { locale: 'vi' },
    );

    expect(
      screen.getByRole('link', {
        name: 'Thuê xe theo giờ Thuê xe có tài xế và tự chọn nơi muốn đi',
      }),
    ).toHaveAttribute('href', '/vi/hourly-car-hire');
  });

  it.each([
    ['AC1 with tours', TOURS],
    ['AC2 with no tour', []],
  ])('%s, has no link while the admin has no hourly package', (_case, tours) => {
    renderWithProviders(
      <TourList
        tours={tours}
        vndPerUsd={26_000}
        contactLinks={CHANNELS}
        hasHourlyPackages={false}
      />,
    );

    expect(screen.queryByRole('link', { name: /Hourly car hire/ })).toBeNull();
  });
});
