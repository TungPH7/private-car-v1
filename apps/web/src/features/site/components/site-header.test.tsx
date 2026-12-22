import { afterEach, describe, expect, it, vi } from 'vitest';

import { SiteHeader } from '~/features/site/components/site-header';
import { trackLead } from '~/lib/analytics/lead';
import { type RouteSlugMap } from '~/lib/routes/route-slug-map';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// The header of the web (USR-HOME01.1, .2, .5, .6 of PCAR-8): the wordmark of the configuration, the language switcher,
// and "Chat with us" to WhatsApp only when WhatsApp has a value (AC4, AC31). The main menu [3] shows the items that have
// a page, "Routes" from Epic PCAR-52, in the bar and in the mobile menu (AC15 of PCAR-52), and no other (AC6). The locale-aware navigation of next-intl needs the App Router: a faithful
// stub stands in for it, as in the test of the language switcher.
const navigation = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('~/i18n/navigation', () => ({
  usePathname: () => navigation.pathname,
  getPathname: ({ href, locale }: { href: string; locale: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

// AC36: the contact links send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

afterEach(() => {
  navigation.pathname = '/';
});

const [whatsappLink] = buildContactLinks({ whatsapp: '15555550100' });

describe('<SiteHeader />', () => {
  it('is the banner landmark of the page', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" />);

    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  it('shows the brand name of the configuration as the wordmark, linked to the home page of the language', () => {
    renderWithProviders(<SiteHeader brandName="Hoi An Cars" />, { locale: 'ko' });

    expect(screen.getByRole('link', { name: 'Hoi An Cars' })).toHaveAttribute('href', '/ko');
  });

  it('holds the language switcher, named in the language of the page', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" />, { locale: 'vi' });

    expect(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Ngôn ngữ: Tiếng Việt' }),
    ).toBeInTheDocument();
  });

  it('AC19 holds the theme button first in the group on the right, before the language switcher', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />);

    const buttons = within(screen.getByRole('banner')).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Switch to dark mode',
      'Language: English',
      'Open menu',
    ]);
  });

  it('AC3 ends the group on the right with "Open menu", which controls the mobile menu', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />);

    const buttons = within(screen.getByRole('banner')).getAllByRole('button');
    const opener = buttons.at(-1);
    expect(opener).toHaveAccessibleName('Open menu');
    expect(opener).toHaveAttribute('aria-expanded', 'false');
  });

  it('AC4 links "Chat with us" to WhatsApp, in a new tab', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />);

    const chat = within(screen.getByRole('banner')).getAllByRole('link', {
      name: 'Chat with us',
    })[0];
    expect(chat).toHaveAttribute('href', 'https://wa.me/15555550100');
    expect(chat).toHaveAttribute('target', '_blank');
    expect(chat).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('AC36 a click on "Chat with us" sends generate_lead for WhatsApp from the header', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />);
    const [chat] = within(screen.getByRole('banner')).getAllByRole('link', {
      name: 'Chat with us',
    });
    if (chat === undefined) throw new Error('no Chat with us in the header');

    fireEvent.click(chat);

    expect(trackLead).toHaveBeenCalledExactlyOnceWith('whatsapp', 'header');
  });

  it('AC4 shows the text of "Chat with us" next to its icon, for the screens from 900 px', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />);

    expect(screen.getByRole('link', { name: 'Chat with us' })).toHaveTextContent('Chat with us');
  });

  it('AC4 names "Chat with us" in the language of the page, for the icon-only button under 900 px', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />, {
      locale: 'vi',
    });

    expect(screen.getByRole('link', { name: 'Chat với chúng tôi' })).toHaveAttribute(
      'href',
      'https://wa.me/15555550100',
    );
  });

  it('AC4 has no "Chat with us" when WhatsApp has no value', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" />);

    expect(screen.queryByRole('link', { name: 'Chat with us' })).not.toBeInTheDocument();
    expect(screen.getByRole('banner').innerHTML).not.toContain('wa.me');
  });

  it('AC15 holds the main menu with "Routes" between the wordmark and the group on the right', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />);

    const banner = screen.getByRole('banner');
    const nav = within(banner).getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Routes' })).toHaveAttribute('href', '/en/routes');
    const wordmark = within(banner).getByRole('link', { name: 'Lantern Drivers' });
    const theme = within(banner).getByRole('button', { name: 'Switch to dark mode' });
    expect(wordmark.compareDocumentPosition(nav)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(nav.compareDocumentPosition(theme)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('AC15 marks "Routes" of the bar as the current page on the page of a route', () => {
    navigation.pathname = '/routes/hoi-an-to-hue';
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" />);

    const nav = within(screen.getByRole('banner')).getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Routes' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('AC6 shows no item of the main menu whose page is not made yet', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />);

    for (const item of ['Fleet', 'Reviews', 'Travel guide']) {
      expect(screen.getByRole('banner')).not.toHaveTextContent(item);
    }
  });

  it('AC6 links only to the route list and the home pages of the six languages, besides WhatsApp, in the bar and in the mobile menu', () => {
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" chatLink={whatsappLink} />);

    const hrefs = within(screen.getByRole('banner'))
      .getAllByRole('link', { hidden: true })
      .map((link) => link.getAttribute('href'));
    // The bar: the wordmark, "Routes", "Day trips", the six languages and WhatsApp; the closed mobile menu: the same again.
    const bar = [
      '/en',
      '/en/routes',
      '/en/day-trips',
      '/en',
      '/vi',
      '/ko',
      '/zh',
      '/ja',
      '/fr',
      'https://wa.me/15555550100',
    ];
    expect(hrefs.sort()).toEqual([...bar, ...bar].sort());
  });

  it('AC28 hands the slugs of the routes to the language switcher of the bar and to the mobile menu', () => {
    navigation.pathname = '/routes/hoi-an-to-hue';
    const routeSlugs: RouteSlugMap = {
      'hoi-an-to-hue': { en: 'hoi-an-to-hue', ko: 'hoi-an-to-hue', fr: 'hoi-an-a-hue' },
    };
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" routeSlugs={routeSlugs} />);

    // The two language lists, not the lists of the main menu.
    const lists = within(screen.getByRole('banner'))
      .getAllByRole('list', { hidden: true })
      .filter((list) => list.closest('nav') === null);
    expect(lists).toHaveLength(2);
    for (const list of lists) {
      expect(
        within(list)
          .getAllByRole('link', { hidden: true })
          .map((link) => link.getAttribute('href')),
      ).toEqual([
        '/en/routes/hoi-an-to-hue',
        '/vi/routes',
        '/ko/routes/hoi-an-to-hue',
        '/zh/routes',
        '/ja/routes',
        '/fr/routes/hoi-an-a-hue',
      ]);
    }
  });

  it('AC8 hands the slugs of the tours to the language switcher of the bar and to the mobile menu', () => {
    navigation.pathname = '/day-trips/hue-city-tour';
    const tourSlugs: RouteSlugMap = {
      'hue-city-tour': { en: 'hue-city-tour', ko: 'hue-city-tour-ko', fr: 'tour-de-hue' },
    };
    renderWithProviders(<SiteHeader brandName="Lantern Drivers" tourSlugs={tourSlugs} />);

    const lists = within(screen.getByRole('banner'))
      .getAllByRole('list', { hidden: true })
      .filter((list) => list.closest('nav') === null);
    expect(lists).toHaveLength(2);
    for (const list of lists) {
      expect(
        within(list)
          .getAllByRole('link', { hidden: true })
          .map((link) => link.getAttribute('href')),
      ).toEqual([
        '/en/day-trips/hue-city-tour',
        '/vi/day-trips',
        '/ko/day-trips/hue-city-tour-ko',
        '/zh/day-trips',
        '/ja/day-trips',
        '/fr/day-trips/tour-de-hue',
      ]);
    }
  });
});
