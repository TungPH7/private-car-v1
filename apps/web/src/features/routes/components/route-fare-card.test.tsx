import { describe, expect, it } from 'vitest';

import { RouteFareCard } from '~/features/routes/components/route-fare-card';
import { type RouteSummary } from '~/lib/routes/route-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-140 (PCAR-148). The white card of another route from the same origin (USR-ROUT02.18; AC20): the cover or the
// ld-photo placeholder over the name, an H3 that links to the route page, the time and the distance, and the price of
// each car with one, "VND" on a line of its own and about how much in USD under it. No "Airport pickup" badge.

const SIZES = '(min-width: 900px) 384px, 78vw';

/** Da Nang Airport → Hội An, in English: both cars. */
const AIRPORT_TO_HOI_AN: RouteSummary = {
  id: '01970000-0000-7000-8000-000000000204',
  slug: 'da-nang-airport-to-hoi-an',
  name: 'Da Nang Airport to Hoi An private transfer',
  origin: { id: 'p-dad', name: 'Da Nang Airport', nameEn: 'Da Nang Airport', isAirport: true },
  destination: { id: 'p-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
  distanceKm: 35,
  durationMinutes: 50,
  prices: [
    { vehicleType: 'seat-4', vnd: 1_300_000 },
    { vehicleType: 'seat-7', vnd: 1_600_000 },
  ],
  coverImage: { key: '5eed0000000000000000000000000003', width: 1280, height: 854 },
  alternates: [{ locale: 'en', slug: 'da-nang-airport-to-hoi-an' }],
};

function renderCard(
  route: Partial<RouteSummary> = {},
  { vndPerUsd = 26_000, locale = 'en' }: { vndPerUsd?: number | null; locale?: 'en' | 'vi' } = {},
) {
  return renderWithProviders(
    <RouteFareCard
      route={{ ...AIRPORT_TO_HOI_AN, ...route }}
      vndPerUsd={vndPerUsd}
      sizes={SIZES}
    />,
    { locale },
  );
}

/** The price columns of the card: each car, its VND price, and its USD price when there is one. */
function fares(card: HTMLElement): string[][] {
  return Array.from(card.querySelectorAll('.ld-fare')).map((column) =>
    Array.from(column.children).map((cell) => cell.textContent ?? ''),
  );
}

describe('<RouteFareCard />', () => {
  it('is named "origin → destination" by an H3, whose link goes to the route page by its slug', () => {
    renderCard({}, { locale: 'vi' });

    const heading = screen.getByRole('heading', { level: 3, name: 'Da Nang Airport → Hoi An' });
    expect(within(heading).getByRole('link', { name: 'Da Nang Airport → Hoi An' })).toHaveAttribute(
      'href',
      '/vi/routes/da-nang-airport-to-hoi-an',
    );
  });

  it('has one link, so one tab stop', () => {
    renderCard();

    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('shows the time and the distance, each with an icon that assistive technology skips', () => {
    const { container } = renderCard({ durationMinutes: 150, distanceKm: 100 });

    const facts = Array.from(container.querySelectorAll('.ld-card__meta > span'));
    expect(facts.map((fact) => fact.textContent?.replace(/\s/g, ' '))).toEqual([
      '≈ 2 hours 30 minutes',
      '100 km',
    ]);
    for (const fact of facts) {
      expect(fact.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('shows the price of each car: the number, "VND" apart from it, then about how much in USD', () => {
    const { container } = renderCard();

    expect(fares(container)).toEqual([
      ['4 seats', '1,300,000\u00a0VND', '~$50'],
      ['7 seats', '1,600,000\u00a0VND', '~$62'],
    ]);
    expect(container.querySelector('.ld-fare .ld-vnd__amount')).toHaveTextContent('1,300,000');
    expect(container.querySelector('.ld-fare .ld-vnd__unit')).toHaveTextContent('VND');
    expect(screen.getByText('~$50')).toHaveAttribute('aria-label', 'about 50 US dollars');
  });

  it('has no USD price when the admin has set no exchange rate', () => {
    const { container } = renderCard({}, { vndPerUsd: null });

    expect(fares(container)).toEqual([
      ['4 seats', '1,300,000\u00a0VND'],
      ['7 seats', '1,600,000\u00a0VND'],
    ]);
  });

  it('leaves out a car with no price', () => {
    const { container } = renderCard({ prices: [{ vehicleType: 'seat-4', vnd: 1_100_000 }] });

    expect(fares(container)).toEqual([['4 seats', '1,100,000\u00a0VND', '~$42']]);
  });

  it('has no "Airport pickup" badge, even from an airport: every card of the row starts there', () => {
    renderCard();

    expect(screen.queryByText('Airport pickup')).toBeNull();
  });

  it('shows the cover lazily, with an empty alt, as the name stands under it', () => {
    const { container } = renderCard();

    const image = container.querySelector('img');
    expect(image).toHaveClass('ld-card__media');
    expect(image).toHaveAttribute('alt', '');
    expect(image).toHaveAttribute('sizes', SIZES);
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).not.toHaveAttribute('fetchpriority');
  });

  it('shows the ld-photo placeholder, and no image, for a route with no cover', () => {
    const { container } = renderCard({ coverImage: null });

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.ld-card__media')).toHaveAttribute('aria-hidden', 'true');
  });
});
