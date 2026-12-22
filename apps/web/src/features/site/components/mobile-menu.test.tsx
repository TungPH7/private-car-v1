import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { MobileMenu } from '~/features/site/components/mobile-menu';
import { trackLead } from '~/lib/analytics/lead';
import { type RouteSlugMap } from '~/lib/routes/route-slug-map';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { renderWithProviders, screen, within } from '~/testing/render';

// The mobile menu of the web (USR-HOME01.7 of PCAR-8, AC3, AC6): "Open menu" opens a modal dialog named "Menu" with the
// wordmark, "Close menu", the main menu with "Routes" and "Day trips" (USR-HOME01.30, AC15 of PCAR-52, AC3 of
// PCAR-104), the six languages, the theme switch and "Chat with us"; no link of a page not made yet. The close button
// and Escape close it and give the focus back to "Open menu"; Tab stays in it.
//
// jsdom has <dialog> but neither showModal() nor close(): a fake of the two, faithful to what the page needs (the open
// attribute, and the close event), stands in for them. e2e/mobile-menu.spec.ts runs the real dialog of Chrome.
const navigation = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('~/i18n/navigation', () => ({
  usePathname: () => navigation.pathname,
  getPathname: ({ href, locale }: { href: string; locale: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));
// AC36: the contact links send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));
vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'system', setTheme: vi.fn() }),
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(() => {
  navigation.pathname = '/';
});

const [whatsappLink] = buildContactLinks({ whatsapp: '15555550100' });

async function openMenu(locale: 'en' | 'vi' = 'en', withChat = true) {
  const rendered = renderWithProviders(
    <MobileMenu brandName="Lantern Drivers" chatLink={withChat ? whatsappLink : undefined} />,
    { locale },
  );
  await rendered.user.click(
    screen.getByRole('button', { name: locale === 'vi' ? 'Mở menu' : 'Open menu' }),
  );
  return {
    ...rendered,
    dialog: screen.getByRole('dialog', { name: locale === 'vi' ? 'Menu của trang' : 'Menu' }),
  };
}

describe('<MobileMenu />', () => {
  it('AC3 has an "Open menu" button, closed, that controls the menu', () => {
    renderWithProviders(<MobileMenu brandName="Lantern Drivers" chatLink={whatsappLink} />);

    const opener = screen.getByRole('button', { name: 'Open menu' });
    expect(opener).toHaveAttribute('aria-expanded', 'false');
    expect(opener).toHaveAttribute('type', 'button');
    expect(opener).toHaveClass('ld-iconbtn');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.getElementById(opener.getAttribute('aria-controls') ?? '')?.tagName).toBe(
      'DIALOG',
    );
  });

  it('AC3 opens a modal dialog named "Menu" on the thick glass, and moves the focus to "Close menu"', async () => {
    const { dialog } = await openMenu();

    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveClass('ld-glass-thick');
    expect(screen.getByRole('button', { name: 'Open menu', hidden: true })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(within(dialog).getByRole('button', { name: 'Close menu' })).toHaveFocus();
  });

  it('AC3 holds the wordmark, linked to the home page of the language', async () => {
    const { dialog } = await openMenu('vi');

    expect(within(dialog).getByRole('link', { name: 'Lantern Drivers' })).toHaveAttribute(
      'href',
      '/vi',
    );
  });

  it('AC3 holds the six languages, each a link with its hreflang and lang, the current one marked', async () => {
    const { dialog } = await openMenu();

    const list = within(dialog).getByRole('list', { name: 'Language' });
    const rows = within(list).getAllByRole('link');
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      '/en',
      '/vi',
      '/ko',
      '/zh',
      '/ja',
      '/fr',
    ]);
    expect(rows.map((row) => row.getAttribute('hreflang'))).toEqual([
      'en',
      'vi',
      'ko',
      'zh-Hans',
      'ja',
      'fr',
    ]);
    expect(rows.map((row) => row.getAttribute('lang'))).toEqual([
      'en',
      'vi',
      'ko',
      'zh-Hans',
      'ja',
      'fr',
    ]);
    expect(within(list).getByRole('link', { name: /English/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('AC28 on the page of a route, links each language to the same route by its slug there, or to its route list', async () => {
    navigation.pathname = '/routes/da-nang-to-hoi-an';
    const routeSlugs: RouteSlugMap = {
      'da-nang-to-hoi-an': {
        en: 'da-nang-to-hoi-an',
        vi: 'da-nang-di-hoi-an',
        ko: 'da-nang-to-hoi-an',
      },
    };
    const { user } = renderWithProviders(
      <MobileMenu brandName="Lantern Drivers" routeSlugs={routeSlugs} />,
    );
    await user.click(screen.getByRole('button', { name: 'Open menu' }));

    const list = within(screen.getByRole('dialog', { name: 'Menu' })).getByRole('list', {
      name: 'Language',
    });
    expect(
      within(list)
        .getAllByRole('link')
        .map((row) => row.getAttribute('href')),
    ).toEqual([
      '/en/routes/da-nang-to-hoi-an',
      '/vi/routes/da-nang-di-hoi-an',
      '/ko/routes/da-nang-to-hoi-an',
      '/zh/routes',
      '/ja/routes',
      '/fr/routes',
    ]);
  });

  it('AC8 on the page of a tour, links each language to the same tour by its slug there, or to its list of day trips', async () => {
    navigation.pathname = '/day-trips/hue-city-tour-3-sites';
    const { user } = renderWithProviders(
      <MobileMenu
        brandName="Lantern Drivers"
        tourSlugs={{
          'hue-city-tour-3-sites': {
            en: 'hue-city-tour-3-sites',
            vi: 'hue-city-tour-3-diem',
            ko: 'hue-city-tour-3-sites',
          },
        }}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Open menu' }));

    const list = within(screen.getByRole('dialog', { name: 'Menu' })).getByRole('list', {
      name: 'Language',
    });
    expect(
      within(list)
        .getAllByRole('link')
        .map((row) => row.getAttribute('href')),
    ).toEqual([
      '/en/day-trips/hue-city-tour-3-sites',
      '/vi/day-trips/hue-city-tour-3-diem',
      '/ko/day-trips/hue-city-tour-3-sites',
      '/zh/day-trips',
      '/ja/day-trips',
      '/fr/day-trips',
    ]);
  });

  it('AC3 keeps the query of the page on the rows of the languages, so gclid and utm_* survive', async () => {
    window.history.replaceState(null, '', '/en?gclid=abc&utm_source=x');
    try {
      const { dialog } = await openMenu();

      expect(within(dialog).getByRole('link', { name: /Tiếng Việt/ })).toHaveAttribute(
        'href',
        '/vi?gclid=abc&utm_source=x',
      );
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('AC3 holds the theme switch: Light, Dark and Same as device', async () => {
    const { dialog } = await openMenu();

    const group = within(dialog).getByRole('group', { name: 'Theme' });
    expect(
      within(group)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Light', 'Dark', 'Same as device']);
  });

  it('AC3 holds "Chat with us", a full-width primary button to WhatsApp, in a new tab', async () => {
    const { dialog } = await openMenu();

    const chat = within(dialog).getByRole('link', { name: 'Chat with us' });
    expect(chat).toHaveAttribute('href', 'https://wa.me/15555550100');
    expect(chat).toHaveAttribute('target', '_blank');
    expect(chat).toHaveAttribute('rel', 'noopener noreferrer');
    expect(chat).toHaveClass('ld-btn', 'ld-btn--primary', 'ld-btn--lg', 'ld-btn--block');
  });

  it('AC36 a click on "Chat with us" sends generate_lead for WhatsApp from the mobile menu', async () => {
    const { dialog, user } = await openMenu();

    await user.click(within(dialog).getByRole('link', { name: 'Chat with us' }));

    expect(trackLead).toHaveBeenCalledExactlyOnceWith('whatsapp', 'mobile_menu');
  });

  it('AC3 has no "Chat with us" when WhatsApp has no value', async () => {
    const { dialog } = await openMenu('en', false);

    expect(within(dialog).queryByRole('link', { name: 'Chat with us' })).not.toBeInTheDocument();
    expect(dialog.innerHTML).not.toContain('wa.me');
  });

  it('AC3 names its buttons and the dialog in the language of the page', async () => {
    const { dialog } = await openMenu('vi');

    expect(within(dialog).getByRole('button', { name: 'Đóng menu' })).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Chat với chúng tôi' })).toBeInTheDocument();
  });

  it('AC3 closes with "Close menu" and gives the focus back to "Open menu"', async () => {
    const { user, dialog } = await openMenu();

    await user.click(within(dialog).getByRole('button', { name: 'Close menu' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const opener = screen.getByRole('button', { name: 'Open menu' });
    expect(opener).toHaveAttribute('aria-expanded', 'false');
    expect(opener).toHaveFocus();
  });

  it('AC3 closes with Escape and gives the focus back to "Open menu"', async () => {
    const { user } = await openMenu();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open menu' })).toHaveFocus();
  });

  it('AC3 keeps Tab inside the menu: from the last control to the first, and back with Shift+Tab', async () => {
    const { user, dialog } = await openMenu();
    const wordmark = within(dialog).getByRole('link', { name: 'Lantern Drivers' });
    const chat = within(dialog).getByRole('link', { name: 'Chat with us' });

    chat.focus();
    await user.tab();
    expect(wordmark).toHaveFocus();

    await user.tab({ shift: true });
    expect(chat).toHaveFocus();
  });

  it('AC3 lets Tab move on between the controls inside the menu: "Close menu", "Routes", "Day trips", then the languages', async () => {
    const { user, dialog } = await openMenu();

    await user.tab();
    expect(within(dialog).getByRole('link', { name: 'Routes' })).toHaveFocus();

    await user.tab();
    expect(within(dialog).getByRole('link', { name: 'Day trips' })).toHaveFocus();

    await user.tab();
    expect(within(dialog).getByRole('link', { name: /English/ })).toHaveFocus();
  });

  it('AC15 holds the main menu with "Routes" to the route list, under "Close menu" and before "Language"', async () => {
    const { dialog } = await openMenu();

    const nav = within(dialog).getByRole('navigation', { name: 'Main' });
    const routes = within(nav).getByRole('link', { name: 'Routes' });
    expect(routes).toHaveAttribute('href', '/en/routes');
    expect(routes).not.toHaveAttribute('aria-current');
    const close = within(dialog).getByRole('button', { name: 'Close menu' });
    const language = within(dialog).getByText('Language');
    expect(close.compareDocumentPosition(nav)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(nav.compareDocumentPosition(language)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('AC15 marks "Routes" as the current page on the route list, in the language of the page', async () => {
    navigation.pathname = '/routes';
    const { dialog } = await openMenu('vi');

    const nav = within(dialog).getByRole('navigation', { name: 'Menu chính' });
    expect(within(nav).getByRole('link', { name: 'Tuyến xe' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('AC6 links only to the route list, the list of day trips, the home pages of the six languages and WhatsApp: no page not made yet', async () => {
    const { dialog } = await openMenu();

    const hrefs = within(dialog)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    expect(hrefs.sort()).toEqual(
      [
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
      ].sort(),
    );
    for (const item of ['Fleet', 'Reviews', 'Travel guide']) {
      expect(dialog).not.toHaveTextContent(item);
    }
  });
});
