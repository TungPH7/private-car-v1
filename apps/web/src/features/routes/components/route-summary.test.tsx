import { describe, expect, it } from 'vitest';

import { RouteSummary } from '~/features/routes/components/route-summary';
import { type RouteDetail } from '~/lib/routes/route-schema';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-52, Story PCAR-66. The summary of a route page (USR-ROUT02.8): first the sentence the web builds from the
// route, "Câu trả lời đầu trang" of the SEO section of the SPEC, then the intro of the admin, plain text, one paragraph
// per block between blank lines (AC16, NFR11).

/** Huế → Hội An in English, as in the example of AC16: about 3 hours, 120 km, 1,200,000 VND and 1,500,000 VND. */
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
    { vehicleType: 'seat-7', vnd: 1_500_000 },
  ],
  coverImage: { key: '5eed0000000000000000000000000003', width: 1280, height: 854 },
  alternates: [{ locale: 'en', slug: 'hue-to-hoi-an' }],
  seoTitle: 'Hue to Hoi An Private Car with Driver',
  seoDescription: 'Hue to Hoi An by private car over the Hai Van Pass.',
  intro: 'The road leaves Hue for the coast.\n\nThen it climbs the Hai Van Pass.',
  included: [],
  excluded: [],
  stops: [],
  airportPickup: null,
};

const AC16_SENTENCE =
  'Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000 VND (~$46) per car, in a 4- or 7-seat car.';

/** The text of each paragraph of the block, in order, with the spaces of Intl as plain spaces. */
function paragraphs(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('p')).map((p) =>
    (p.textContent ?? '').replace(/\s/g, ' '),
  );
}

describe('<RouteSummary />', () => {
  it('AC16 starts with the sentence of the example, in /en at the rate of 26,000', () => {
    const { container } = renderWithProviders(
      <RouteSummary route={HUE_TO_HOI_AN} vndPerUsd={26_000} />,
    );

    expect(paragraphs(container)[0]).toBe(AC16_SENTENCE);
  });

  it('AC16 then shows the intro, one paragraph per block between blank lines', () => {
    const { container } = renderWithProviders(
      <RouteSummary route={HUE_TO_HOI_AN} vndPerUsd={26_000} />,
    );

    expect(paragraphs(container)).toEqual([
      AC16_SENTENCE,
      'The road leaves Hue for the coast.',
      'Then it climbs the Hai Van Pass.',
    ]);
  });

  it('AC16 with an empty intro, the block has the sentence only', () => {
    const { container } = renderWithProviders(
      <RouteSummary route={{ ...HUE_TO_HOI_AN, intro: null }} vndPerUsd={26_000} />,
    );

    expect(paragraphs(container)).toEqual([AC16_SENTENCE]);
  });

  it('AC16 an intro of blank lines only is an empty intro', () => {
    const { container } = renderWithProviders(
      <RouteSummary route={{ ...HUE_TO_HOI_AN, intro: ' \n\n  \n' }} vndPerUsd={26_000} />,
    );

    expect(paragraphs(container)).toEqual([AC16_SENTENCE]);
  });

  it('AC16 with the 4-seat price only, the sentence ends with "in a 4-seat car."', () => {
    const { container } = renderWithProviders(
      <RouteSummary
        route={{ ...HUE_TO_HOI_AN, prices: [{ vehicleType: 'seat-4', vnd: 1_200_000 }] }}
        vndPerUsd={26_000}
      />,
    );

    expect(paragraphs(container)[0]).toMatch(/ in a 4-seat car\.$/);
  });

  it('names the 7-seat car alone when it is the only price, with that price', () => {
    const { container } = renderWithProviders(
      <RouteSummary
        route={{ ...HUE_TO_HOI_AN, prices: [{ vehicleType: 'seat-7', vnd: 1_500_000 }] }}
        vndPerUsd={26_000}
      />,
    );

    expect(paragraphs(container)[0]).toMatch(
      /from 1,500,000 VND \(~\$58\) per car, in a 7-seat car\.$/,
    );
  });

  it('AC25 with no exchange rate, the sentence has the VND price only, with no USD in brackets', () => {
    const { container } = renderWithProviders(
      <RouteSummary route={HUE_TO_HOI_AN} vndPerUsd={null} />,
    );

    expect(paragraphs(container)[0]).toBe(
      'Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000 VND per car, in a 4- or 7-seat car.',
    );
  });

  it('AC24 writes the sentence of /vi in the numbers and words of Vietnamese', () => {
    const { container } = renderWithProviders(
      <RouteSummary
        route={{
          ...HUE_TO_HOI_AN,
          origin: { ...HUE_TO_HOI_AN.origin, name: 'Huế' },
          destination: { ...HUE_TO_HOI_AN.destination, name: 'Hội An' },
          durationMinutes: 150,
          distanceKm: 1_250,
        }}
        vndPerUsd={26_000}
      />,
      { locale: 'vi' },
    );

    expect(paragraphs(container)[0]).toBe(
      'Xe riêng từ Huế đến Hội An: ≈ 2 giờ 30 phút, 1.250 km. Giá cố định từ 1.200.000 VND (~$46) cho cả xe, chọn xe 4 chỗ hoặc 7 chỗ.',
    );
  });

  it('NFR11 shows markup in the intro as text, never as HTML', () => {
    renderWithProviders(
      <RouteSummary
        route={{ ...HUE_TO_HOI_AN, intro: '<b>Bold</b> <script>alert(1)</script>' }}
        vndPerUsd={26_000}
      />,
    );

    expect(screen.getByText('<b>Bold</b> <script>alert(1)</script>')).toBeInTheDocument();
    expect(document.querySelector('b, script')).toBeNull();
  });
});
