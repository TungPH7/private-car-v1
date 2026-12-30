import { describe, expect, it } from 'vitest';

import { type Locale } from '~/config/i18n';
import { DriverProfile, type DriverProfileProps } from '~/features/fleet/components/driver-profile';
import { DEMO_AN, DEMO_BINH } from '~/testing/drivers';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-154. The profile of one driver (USR-FLT02.3–.7; AC6, AC7): its photo, name, languages, years, home, and the
// two texts of the admin, each in English on its own when it has no version in the language of the page.

const IN_2027 = Date.parse('2027-06-15T05:00:00Z');

const renderProfile = (changes: Partial<DriverProfileProps> = {}, locale: Locale = 'en') =>
  renderWithProviders(<DriverProfile driver={DEMO_AN} now={IN_2027} {...changes} />, { locale });

const chips = (name: string) =>
  within(screen.getByRole('list', { name }))
    .getAllByRole('listitem')
    .map((chip) => [chip.textContent, chip.getAttribute('lang')]);

describe('<DriverProfile />', () => {
  it('AC6 is a section the strip of the page leads to, named after the driver, with the photo', () => {
    renderProfile();

    const profile = screen.getByRole('region', { name: 'Demo An' });
    expect(profile).toHaveAttribute('id', `driver-${DEMO_AN.id}`);
    expect(within(profile).getByRole('heading', { level: 2 })).toHaveTextContent('Demo An');
    expect(within(profile).getByRole('img', { name: 'Demo An' })).toHaveAttribute(
      'src',
      `/driver-photos/${DEMO_AN.photo.key}-large.jpg`,
    );
  });

  it('AC6 has the languages by their own names, the years and the home, then the two texts', () => {
    renderProfile({ driver: DEMO_BINH });

    expect(chips('Speaks')).toEqual([
      ['English', 'en'],
      ['Tiếng Việt', 'vi'],
      ['한국어', 'ko'],
    ]);
    expect(screen.getByText('11 years driving')).toBeInTheDocument();
    expect(screen.getByText('Lives in Da Nang')).toBeInTheDocument();
    expect(screen.getByRole('blockquote')).toHaveTextContent(DEMO_BINH.highlight.text);
    expect(screen.getByText(/I like early starts\./)).toBeInTheDocument();
  });

  it('AC6 calls Chinese 中文, as a language someone speaks', () => {
    renderProfile({ driver: { ...DEMO_AN, languages: ['zh', 'ja', 'fr'] } });

    expect(chips('Speaks')).toEqual([
      ['中文', 'zh-Hans'],
      ['日本語', 'ja'],
      ['Français', 'fr'],
    ]);
  });

  it('AC7 in French, has the years, the home and the labels in French, and the English texts marked so', () => {
    renderProfile({ driver: { ...DEMO_AN, languages: ['vi', 'en'] } }, 'fr');

    expect(screen.getByText('15 ans de conduite')).toBeInTheDocument();
    expect(screen.getByText('Habite à Hué')).toBeInTheDocument();
    expect(chips('Langues parlées').map(([name]) => name)).toEqual(['Tiếng Việt', 'English']);
    expect(screen.getByRole('blockquote')).toHaveAttribute('lang', 'en');
    expect(screen.getByText(/I live in Hue\./)).toHaveAttribute('lang', 'en');
  });

  it('AC7 marks each text on its own: a French highlight beside an English introduction', () => {
    renderProfile(
      { driver: { ...DEMO_AN, highlight: { text: 'Je connais les ruelles.', locale: 'fr' } } },
      'fr',
    );

    expect(screen.getByRole('blockquote')).not.toHaveAttribute('lang');
    expect(screen.getByText(/I live in Hue\./)).toHaveAttribute('lang', 'en');
  });

  it('AC6 writes one year in the singular', () => {
    renderProfile({ driver: { ...DEMO_AN, drivingSince: 2026 } });

    expect(screen.getByText('1 year driving')).toBeInTheDocument();
  });

  it('shows the texts of the admin as plain text, never as HTML', () => {
    const text = '<b>Bold</b>';
    const { container } = renderProfile({
      driver: { ...DEMO_AN, introduction: { text, locale: 'en' } },
    });

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(container.querySelector('b')).toBeNull();
  });
});
