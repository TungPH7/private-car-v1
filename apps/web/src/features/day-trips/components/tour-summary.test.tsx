import { describe, expect, it } from 'vitest';

import { TourSummary } from '~/features/day-trips/components/tour-summary';
import { type TourDetail } from '~/lib/tours/tour-schema';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-104, Story PCAR-112. The summary of a tour page (USR-TRIP02.8): first the sentence the web builds, "Câu tóm
// tắt đầu trang" of the SEO section of the SPEC, always there; then the intro of the admin, plain text, one paragraph
// per block between blank lines (AC5, NFR10).

const place = (name: string) => ({
  kind: 'PLACE' as const,
  time: null,
  place: { id: `place-${name}`, name, description: null, image: null },
});

/** Hue City Tour – 3 Sites, as the example of the SPEC. */
const HUE_CITY_TOUR: TourDetail = {
  id: 'tour-hue-3',
  slug: 'hue-city-tour-3-sites',
  name: 'Hue City Tour – 3 Sites',
  startPlace: { id: 'place-hue', name: 'Hue' },
  durationMinutes: 480,
  prices: [
    { vehicleType: 'seat-4', vnd: 700_000 },
    { vehicleType: 'seat-7', vnd: 800_000 },
  ],
  coverImage: null,
  alternates: [{ locale: 'en', slug: 'hue-city-tour-3-sites' }],
  nameEn: 'Hue City Tour – 3 Sites',
  seoTitle: 'Hue City Tour, 3 Sites by Private Car',
  seoDescription: 'Hue City Tour by private car and driver.',
  intro: 'Start early for the Imperial City.\n\nThe tombs are quiet after noon.',
  included: [],
  excluded: [],
  itinerary: [place('Imperial City'), place('Thien Mu Pagoda'), place('Khai Dinh Tomb')],
};

const SENTENCE_EN =
  'Private day trip from Hue: ≈ 8 hours, including Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price from 700,000 VND (~$27) per car, in a 4- or 7-seat car.';

/** The text of each paragraph of the block, in order, with the spaces of Intl as plain spaces. */
function paragraphs(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('p')).map((p) =>
    (p.textContent ?? '').replace(/\s/g, ' '),
  );
}

describe('<TourSummary />', () => {
  it('starts with the sentence of the SPEC, then the intro, a paragraph per block', () => {
    const { container } = renderWithProviders(
      <TourSummary tour={HUE_CITY_TOUR} vndPerUsd={26_000} />,
    );

    expect(paragraphs(container)).toEqual([
      SENTENCE_EN,
      'Start early for the Imperial City.',
      'The tombs are quiet after noon.',
    ]);
  });

  it('writes the sentence of /vi as the example of the SPEC', () => {
    const { container } = renderWithProviders(
      <TourSummary
        tour={{
          ...HUE_CITY_TOUR,
          startPlace: { id: 'place-hue', name: 'Huế' },
          itinerary: [place('Đại Nội'), place('chùa Thiên Mụ'), place('lăng Khải Định')],
          intro: null,
        }}
        vndPerUsd={26_000}
      />,
      { locale: 'vi' },
    );

    expect(paragraphs(container)).toEqual([
      'Tour riêng trong ngày từ Huế: ≈ 8 giờ, gồm Đại Nội, chùa Thiên Mụ và lăng Khải Định. Giá cố định từ 700.000 VND (~$27) cho cả xe, chọn xe 4 chỗ hoặc 7 chỗ.',
    ]);
  });

  it('leaves out the places for a tour whose itinerary has none', () => {
    const { container } = renderWithProviders(
      <TourSummary tour={{ ...HUE_CITY_TOUR, intro: null, itinerary: [] }} vndPerUsd={null} />,
    );

    expect(paragraphs(container)).toEqual([
      'Private day trip from Hue: ≈ 8 hours. Fixed price from 700,000 VND per car, in a 4- or 7-seat car.',
    ]);
  });

  it('NFR10 shows markup in the intro as text, never as HTML', () => {
    renderWithProviders(
      <TourSummary tour={{ ...HUE_CITY_TOUR, intro: '<b>Early</b>' }} vndPerUsd={26_000} />,
    );

    expect(screen.getByText('<b>Early</b>')).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });
});
