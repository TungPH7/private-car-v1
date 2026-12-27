import { describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { AboutPage } from '~/features/info-pages/components/about-page';
import { trackLead } from '~/lib/analytics/lead';
import { type InfoPageResponse } from '~/lib/info-pages/info-page-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// About us (USR-INFO01 of docs/specs/PCAR-152/design.md; AC5, AC6 of Epic PCAR-152).

vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const BRAND = 'Lantern Drivers';
const LINKS = buildContactLinks({ whatsapp: '15555550100', phone: '15555550102' });
const PHOTO = { key: 'a'.repeat(32), width: 1600, height: 1200 };

function contentOf(change: Partial<InfoPageResponse> = {}): InfoPageResponse {
  return {
    page: 'about',
    locale: 'en',
    contentLocale: 'en',
    locales: ['en', 'vi'],
    title: 'Local drivers of {brand}',
    seoDescription: 'Meet the drivers.',
    body: '{brand} drives you.\n\n## Our **story**\n\nWe wait [for you](/how-booking-works).\n\n> A driver said so.\n\n### Smaller\n\nMore.',
    contentUpdatedAt: '2026-12-26T18:30:00Z',
    image: null,
    ...change,
  };
}

const renderAbout = (
  change: Partial<InfoPageResponse> = {},
  { locale = 'en', links = LINKS }: { locale?: Locale; links?: typeof LINKS } = {},
) =>
  renderWithProviders(
    <AboutPage content={contentOf(change)} brandName={BRAND} contactLinks={links} />,
    { locale },
  );

describe('<AboutPage />', () => {
  it('AC6 has the breadcrumb, one H1 and the lead of the admin, with the name of the brand', () => {
    renderAbout();

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('About us')).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('heading', { level: 1 }).map((h1) => h1.textContent)).toEqual([
      'Local drivers of Lantern Drivers',
    ]);
    expect(screen.getByText('Lantern Drivers drives you.')).toBeInTheDocument();
  });

  it('AC6 has the parts in order: H1, the four strengths, the section of the admin, "Where we drive", the call to action', () => {
    const { container } = renderAbout();

    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Local drivers of Lantern Drivers',
      'Our story',
      'Smaller',
      'Where we drive',
      'Plan your trip with us',
    ]);
    const strengths = [...container.querySelectorAll('.ld-trust-strip__item')];
    expect(strengths.map((strength) => strength.textContent)).toEqual([
      '4- and 7-seat carsFor couples, families and small groups',
      'Price per carFixed before you go, not per person',
      'Book by chatOn the app you already use',
      'Met at arrivalsYour driver holds a sign with your name',
    ]);
    expect(
      strengths[0]?.compareDocumentPosition(screen.getByRole('heading', { name: 'Our story' })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('AC6 draws the Markdown of a section, its quote and its link in the language of the page', () => {
    renderAbout({}, { locale: 'vi' });

    expect(screen.getByRole('blockquote')).toHaveTextContent('A driver said so.');
    expect(screen.getByRole('link', { name: 'for you' })).toHaveAttribute(
      'href',
      '/vi/how-booking-works',
    );
  });

  it('AC6 names five places, each with a link to the list of routes', () => {
    renderAbout();

    const places = within(screen.getByRole('region', { name: 'Where we drive' })).getAllByRole(
      'link',
    );
    expect(places.map((place) => [place.textContent, place.getAttribute('href')])).toEqual(
      ['Da Nang', 'Hoi An', 'Hue', 'Quang Tri', 'Quang Binh'].map((name) => [name, '/en/routes']),
    );
  });

  it('AC6 shows the photo of the admin first and not lazy, with its fixed alt', () => {
    renderAbout({ image: PHOTO });

    const photo = screen.getByRole('img', { name: 'Our drivers with their cars' });
    expect(photo).toHaveAttribute('fetchpriority', 'high');
    expect(photo).toHaveAttribute('loading', 'eager');
    // 4:3 cut to 4:5 at 440px wide is a photo of 733px: the browser asks for what it draws.
    expect(photo).toHaveAttribute('sizes', '(min-width: 900px) 734px, calc(100vw - 2rem)');
  });

  it('asks for a photo of 440px from 900px when it is as narrow as its frame', () => {
    renderAbout({ image: { ...PHOTO, width: 1200, height: 1600 } });

    expect(screen.getByRole('img')).toHaveAttribute(
      'sizes',
      '(min-width: 900px) 440px, calc(100vw - 2rem)',
    );
  });

  it('AC6 has a band of colour with no image and no alt while there is no photo', () => {
    renderAbout();

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('AC6 has the channels that show in the call to action, whose click sends about_cta', () => {
    renderAbout();

    const band = screen.getByRole('region', { name: 'Plan your trip with us' });
    expect(
      within(band)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['WhatsApp', 'Call']);
    fireEvent.click(within(band).getByRole('link', { name: 'Call' }));
    expect(trackLead).toHaveBeenCalledWith('phone', 'about_cta');
  });

  it('has no call to action with no channel', () => {
    renderAbout({}, { links: [] });

    expect(screen.queryByText('Plan your trip with us')).not.toBeInTheDocument();
  });

  it('has no lead and no section for a text with neither', () => {
    renderAbout({ body: '' });

    expect(screen.getAllByRole('heading', { level: 2 }).map((h2) => h2.textContent)).toEqual([
      'Where we drive',
      'Plan your trip with us',
    ]);
  });

  it('AC5 marks the English text of the admin with lang="en" on /ja, and not the words of the web', () => {
    renderAbout({ locale: 'ja', contentLocale: 'en' }, { locale: 'ja' });

    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'en');
    expect(screen.getByText('Lantern Drivers drives you.').closest('[lang]')).toHaveAttribute(
      'lang',
      'en',
    );
    expect(screen.getByRole('region', { name: 'Our story' })).toHaveAttribute('lang', 'en');
    expect(
      screen.getByRole('heading', { name: '運行エリア' }).closest('[lang]:not(html)'),
    ).toBeNull();
  });
});
