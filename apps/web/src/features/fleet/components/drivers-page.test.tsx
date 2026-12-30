import { describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { DriversPage, type DriversPageProps } from '~/features/fleet/components/drivers-page';
import { DEMO_AN, DEMO_BINH, DEMO_CHI } from '~/testing/drivers';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-154, Story PCAR-180. The page of the drivers (USR-FLT02): its head, the strip of round photos, a profile per
// driver in the order of the admin and the call to action (AC6); its state with no driver (AC8).

vi.mock('~/i18n/navigation', async () => {
  const { useLocale } = await import('next-intl');
  return {
    Link: ({ href, ...props }: { href: string }) => (
      <a href={`/${useLocale()}${href === '/' ? '' : href}`} {...props} />
    ),
  };
});

const PROPS: DriversPageProps = {
  settings: {
    brandName: 'Lantern Drivers',
    openingMessages: { en: 'Hello {brand}, a private car please.' },
    contactChannels: { whatsapp: '84905550100', zalo: '84905550101' },
  },
  drivers: [DEMO_BINH, DEMO_AN, DEMO_CHI],
  now: Date.parse('2027-06-15T05:00:00Z'),
};

const renderPage = (changes: Partial<DriversPageProps> = {}, locale: Locale = 'en') =>
  renderWithProviders(<DriversPage {...PROPS} {...changes} />, { locale });

describe('<DriversPage />', () => {
  it('AC6 has the breadcrumb, the one H1 and the lead', () => {
    renderPage();

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/en');
    expect(within(breadcrumb).getByText('Our drivers')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Meet your private driver');
    expect(
      screen.getByText(/^Our private drivers all live in Central Vietnam\./),
    ).toBeInTheDocument();
  });

  it('AC6 has a round photo with the name of each driver, in the order of the admin, that leads to the profile', () => {
    renderPage();

    const strip = screen.getByRole('navigation', { name: 'Drivers' });
    const links = within(strip).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual(
      [DEMO_BINH, DEMO_AN, DEMO_CHI].map(({ firstName, id }) => [firstName, `#driver-${id}`]),
    );
    // The name is the name of the link: the photo adds none.
    expect(within(strip).queryByRole('img')).not.toBeInTheDocument();
    for (const link of links) {
      expect(link.querySelector('img')?.getAttribute('src')).toMatch(/-small\.jpg$/);
      expect(document.getElementById(link.getAttribute('href')?.slice(1) ?? '')).not.toBeNull();
    }
  });

  it('AC6 has a profile per driver in the same order, only the first photo loaded first, then the call to action', () => {
    const { container } = renderPage();

    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Demo Bình', 'Demo An', 'Demo Chi', 'Want a driver who speaks your language?']);
    expect(screen.getByText('11 years driving')).toBeInTheDocument();
    expect(container.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(1);
    expect(screen.getAllByRole('img')[0]).toHaveAttribute('fetchpriority', 'high');
  });

  it('AC6 ends with the channels that show, opening with the message of the site', () => {
    renderPage();

    const band = screen.getByRole('region', { name: 'Want a driver who speaks your language?' });
    expect(band).toHaveTextContent('Say so in your message.');
    expect(within(band).getAllByRole('link')).toHaveLength(2);
    expect(within(band).getByRole('link', { name: /WhatsApp/ })).toHaveAttribute(
      'href',
      `https://wa.me/84905550100?text=${encodeURIComponent('Hello Lantern Drivers, a private car please.')}`,
    );
  });

  it('AC6 has no call to action when no channel shows', () => {
    renderPage({ settings: { ...PROPS.settings, contactChannels: {} } });

    expect(screen.queryByText('Say so in your message.', { exact: false })).not.toBeInTheDocument();
  });

  it('AC8 with no driver, has the H1, the lead of that state and the call to action, and neither strip nor profile', () => {
    renderPage({ drivers: [] });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Meet your private driver');
    expect(
      screen.getByText(
        'Driver profiles are coming soon. Tell us which language you need when you book.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/live in Central Vietnam/)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Drivers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
  });
});
