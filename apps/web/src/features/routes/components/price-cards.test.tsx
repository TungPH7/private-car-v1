import { describe, expect, it, vi } from 'vitest';

import { PriceCards } from '~/features/routes/components/price-cards';
import { trackLead } from '~/lib/analytics/lead';
import { type RouteDetail } from '~/lib/routes/route-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52, Story PCAR-66. The prices of a route page (USR-ROUT02.9–.12): a section named "Prices: {from} to {to}",
// one card per car with a price, with the car, the price in VND and about how much in USD, and how many passengers it
// fits (AC17, AC24, AC25); the note that the price is per car; and, from 900px, the chat buttons, which send
// generate_lead with `route_prices` (plan of PCAR-52, "`lead_location` mới").

// The chat buttons send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const CHANNELS = buildContactLinks({ whatsapp: '15555550100', phone: '15555550102' });

/** Huế → Hội An in English, with the prices of AC24: 1,200,000 ₫ and 1,313,000 ₫. */
const HUE_TO_HOI_AN: RouteDetail = {
  id: '01970000-0000-7000-8000-000000000203',
  slug: 'hue-to-hoi-an',
  name: 'Hue to Hoi An private car',
  origin: { id: 'p-hue', name: 'Hue', nameEn: 'Hue', isAirport: false },
  destination: { id: 'p-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
  distanceKm: 120,
  durationMinutes: 180,
  prices: [
    { vehicleType: 'seat-4', vnd: 1_200_000 },
    { vehicleType: 'seat-7', vnd: 1_313_000 },
  ],
  coverImage: null,
  alternates: [{ locale: 'en', slug: 'hue-to-hoi-an' }],
  seoTitle: 'Hue to Hoi An Private Car with Driver',
  seoDescription: 'Hue to Hoi An by private car over the Hai Van Pass.',
  intro: null,
  included: [],
  excluded: [],
  stops: [],
  airportPickup: null,
};

/** The text of each card, one line per part, with the spaces of Intl as plain spaces. */
function cards(): string[][] {
  return screen
    .getAllByRole('listitem')
    .filter((item) => item.classList.contains('ld-price-card'))
    .map((card) =>
      Array.from(card.children).map((part) => (part.textContent ?? '').replace(/\s/g, ' ')),
    );
}

describe('<PriceCards />', () => {
  it('AC17 is a section named by its H2, "Prices: {from} to {to}"', () => {
    renderWithProviders(
      <PriceCards route={HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(screen.getByRole('region', { name: 'Prices: Hue to Hoi An' })).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Prices: Hue to Hoi An' }),
    );
  });

  it('AC17 AC24 has a card per car with its name, its price in VND and USD, and how many it fits', () => {
    renderWithProviders(
      <PriceCards route={HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(cards()).toEqual([
      ['4 seats', '₫1,200,000', '~$46', 'Fits up to 3 passengers'],
      ['7 seats', '₫1,313,000', '~$51', 'Fits up to 6 passengers'],
    ]);
    expect(screen.getByText('~$51')).toHaveAttribute('aria-label', 'about 51 US dollars');
  });

  it('AC17 AC24 writes the cards of /vi in Vietnamese', () => {
    renderWithProviders(
      <PriceCards route={HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
      { locale: 'vi' },
    );

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Giá xe Hue đi Hoi An');
    expect(cards()).toEqual([
      ['Xe 4 chỗ', '1.200.000 ₫', '~$46', 'Hợp cho tối đa 3 khách'],
      ['Xe 7 chỗ', '1.313.000 ₫', '~$51', 'Hợp cho tối đa 6 khách'],
    ]);
  });

  it('AC24 a car with no price has no card: no empty card, "0 ₫" or "Contact"', () => {
    renderWithProviders(
      <PriceCards
        route={{ ...HUE_TO_HOI_AN, prices: [{ vehicleType: 'seat-4', vnd: 1_200_000 }] }}
        vndPerUsd={26_000}
        contactLinks={CHANNELS}
      />,
    );

    expect(cards()).toEqual([['4 seats', '₫1,200,000', '~$46', 'Fits up to 3 passengers']]);
  });

  it('AC25 with no exchange rate, the cards have no USD price', () => {
    renderWithProviders(
      <PriceCards route={HUE_TO_HOI_AN} vndPerUsd={null} contactLinks={CHANNELS} />,
    );

    expect(cards()).toEqual([
      ['4 seats', '₫1,200,000', 'Fits up to 3 passengers'],
      ['7 seats', '₫1,313,000', 'Fits up to 6 passengers'],
    ]);
    expect(screen.getByRole('region', { name: 'Prices: Hue to Hoi An' })).not.toHaveTextContent(
      '$',
    );
  });

  it('says the price is per car, not per person', () => {
    renderWithProviders(
      <PriceCards route={HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(screen.getByText('Price per car, not per person.')).toBeInTheDocument();
  });

  it('has "Book by chat" and a button per channel, opening it with no message written in advance', () => {
    renderWithProviders(
      <PriceCards route={HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(screen.getByText('Book by chat')).toBeInTheDocument();
    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
  });

  it('sends generate_lead with route_prices when a chat button is clicked', () => {
    renderWithProviders(
      <PriceCards route={HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));

    expect(trackLead).toHaveBeenCalledWith('whatsapp', 'route_prices');
  });

  it('has no chat buttons, nor "Book by chat", with no channel', () => {
    renderWithProviders(<PriceCards route={HUE_TO_HOI_AN} vndPerUsd={26_000} contactLinks={[]} />);

    const section = screen.getByRole('region', { name: 'Prices: Hue to Hoi An' });
    expect(within(section).queryByRole('link')).toBeNull();
    expect(within(section).queryByText('Book by chat')).toBeNull();
  });
});
