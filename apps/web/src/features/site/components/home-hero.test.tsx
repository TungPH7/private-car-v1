import { describe, expect, it } from 'vitest';

import { type Locale } from '~/config/i18n';
import { HomeHero } from '~/features/site/components/home-hero';
import { renderWithProviders, screen } from '~/testing/render';

// The hero of the home page (USR-HOME01.9 to USR-HOME01.12 of PCAR-8): the chip of the area, the one H1 with its
// highlighted words, the lead and the placeholder photo, with the copy of the SEO section of the SPEC in every language
// (AC1, AC2, AC17).

describe('<HomeHero />', () => {
  it('has the one H1 of the page, with the words of the SEO section of the SPEC', () => {
    renderWithProviders(<HomeHero />);

    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Private car with driver across Central Vietnam');
  });

  it('highlights "Central Vietnam" in the H1, with a decorative underline', () => {
    renderWithProviders(<HomeHero />);

    const accent = screen.getByText('Central Vietnam');
    expect(accent.tagName).toBe('SPAN');
    expect(accent.closest('h1')).not.toBeNull();
    expect(accent.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the chip of the area it serves', () => {
    renderWithProviders(<HomeHero />);

    expect(screen.getByText('Da Nang · Hoi An · Hue')).toBeInTheDocument();
  });

  it('shows the lead under the H1, with the kinds of trip, the cars and the price per car', () => {
    renderWithProviders(<HomeHero />);

    expect(
      screen.getByText(
        'Airport transfers, the Hai Van Pass and day trips in a 4- or 7-seat car, with a fixed price per car and stops wherever you like.',
      ),
    ).toBeInTheDocument();
  });

  it('hides the placeholder photo from assistive technology, as it is only decoration', () => {
    const { container } = renderWithProviders(<HomeHero />);

    const photo = container.querySelector('[data-hero-photo]');
    expect(photo).not.toBeNull();
    expect(photo).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('takes the Vietnamese copy of the SEO section of the SPEC word for word', () => {
    renderWithProviders(<HomeHero />, { locale: 'vi' });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Thuê xe riêng có tài xế khắp miền Trung',
    );
    expect(screen.getByText('miền Trung').tagName).toBe('SPAN');
    expect(screen.getByText('Đà Nẵng · Hội An · Huế')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Đón tiễn sân bay, qua đèo Hải Vân và tour trong ngày bằng xe 4 hoặc 7 chỗ, giá cố định theo xe và dừng ở bất cứ đâu bạn muốn.',
      ),
    ).toBeInTheDocument();
  });

  it.each<[Locale, string, string]>([
    ['ko', '베트남 중부', '다낭 · 호이안 · 후에'],
    ['zh', '越南中部', '岘港 · 会安 · 顺化'],
    ['ja', 'ベトナム中部', 'ダナン · ホイアン · フエ'],
    ['fr', 'centre du Vietnam', 'Da Nang · Hoi An · Hué'],
  ])('renders the %s copy, with its own highlighted words and chip', (locale, accent, chip) => {
    renderWithProviders(<HomeHero />, { locale });

    expect(screen.getByText(accent).closest('h1')).not.toBeNull();
    expect(screen.getByText(chip)).toBeInTheDocument();
  });

  // Japanese and Chinese have no spaces: keep-all on the H1 lets it break only where its message says, between words.
  it.each<[Locale, string[]]>([
    ['ja', ['ベトナム中部を', '運転手付き', '専用車で']],
    ['zh', ['越南中部包车，', '专职司机', '全程接送']],
  ])('lets the %s H1 break between its words only', (locale, words) => {
    renderWithProviders(<HomeHero />, { locale });

    const h1 = screen.getByRole('heading', { level: 1 });
    const segments = h1.innerHTML.split('<wbr>').map((html) => html.replace(/<[^>]+>/g, ''));
    expect(segments).toEqual(words);
  });
});

// The message bar of PCAR-52 (USR-HOME01.22): the page gives it to the hero, which holds it after its text.
describe('<HomeHero messageBar />', () => {
  it('AC1 holds the message bar in the hero, after the lead', () => {
    renderWithProviders(<HomeHero messageBar={<form aria-label="Message bar" />} />);

    const bar = screen.getByRole('form', { name: 'Message bar' });
    const section = bar.closest('section');
    expect(section).not.toBeNull();
    const lead = screen.getByText(/^Airport transfers/);
    expect(lead.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('AC10 has no place for a bar when the page gives none', () => {
    const { container } = renderWithProviders(<HomeHero />);

    expect(container.querySelector('[data-message-bar]')).toBeNull();
    expect(screen.queryByRole('form')).toBeNull();
  });
});
