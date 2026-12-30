import { describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { SiteFooter } from '~/features/site/components/site-footer';
import { type PopularDayTrip } from '~/features/site/model/popular-day-trips';
import { type PopularRoute } from '~/features/site/model/popular-routes';
import type * as Navigation from '~/i18n/navigation';
import { trackLead } from '~/lib/analytics/lead';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// The footer of the web (USR-HOME01.14, USR-HOME01.15, USR-HOME01.19 of PCAR-8): the brand block, the chat buttons and
// the copyright line, every brand value from the configuration (AC30), and no button for a channel with no value
// (AC31). Epic PCAR-52 adds the column "Popular routes" (USR-HOME01.16): the routes the layout picks, each linked to its
// page with the text of the SEO section of the SPEC, and no column at all when there is none (AC14, AC15). Epic PCAR-104
// adds the column "Popular day trips" (USR-HOME01.31) in the same way, with the name of each tour (AC2, AC3). Epic
// PCAR-152 adds the column "Help" (USR-HOME01.18) and the legal links of the last row (USR-HOME01.21), only to pages
// that exist (AC4). Epic PCAR-154 adds the cars and the drivers right after "About us", with the words of the main menu
// (AC9).

// AC36: the contact links send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

// The link of the page in view (AC4 of PCAR-152): usePathname gives the path without the language, as in the browser.
const usePathname = vi.hoisted(() => vi.fn(() => '/'));
vi.mock('~/i18n/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof Navigation>()),
  usePathname,
}));

/** The list of the chat buttons (USR-HOME01.15), or null: the one list in the brand block. */
const chatList = () => document.querySelector<HTMLElement>('ul.ld-chat');
const chats = () => {
  const list = chatList();
  if (!list) throw new Error('the footer has no chat button');
  return within(list);
};

/** The names of the columns of links of the footer, in their order. */
const footerColumns = () =>
  screen.queryAllByRole('navigation').map((column) => column.getAttribute('aria-label'));

const allChannels = buildContactLinks({
  whatsapp: '15555550100',
  zalo: '15555550101',
  phone: '15555550102',
  messenger: 'lanterndrivers.test',
  kakaotalk: 'lanterndrivers.test',
  line: 'lanterndrivers.test',
  wechat: 'lanterndrivers.test',
});

describe('<SiteFooter />', () => {
  it('is the contentinfo landmark of the page', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('shows the brand name of the configuration as the wordmark, linked to the home page of the language', () => {
    renderWithProviders(<SiteFooter brandName="Hoi An Cars" contactLinks={[]} year={2027} />, {
      locale: 'vi',
    });

    expect(screen.getByRole('link', { name: 'Hoi An Cars' })).toHaveAttribute('href', '/vi');
  });

  it('describes the area it serves, in the language of the page', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    expect(
      screen.getByText(
        'Private cars with local drivers in Da Nang, Hoi An, Hue, Quang Tri and Quang Binh.',
      ),
    ).toBeInTheDocument();
  });

  it('writes the copyright line with the year and the brand name of the configuration', () => {
    renderWithProviders(<SiteFooter brandName="Hoi An Cars" contactLinks={[]} year={2027} />);

    expect(screen.getByText('© 2027 Hoi An Cars')).toBeInTheDocument();
  });

  it('AC19 holds the theme switch in its bottom row, after the copyright line', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    const themeSwitch = within(screen.getByRole('contentinfo')).getByRole('group', {
      name: 'Theme',
    });
    const copyright = screen.getByText('© 2027 Lantern Drivers');
    expect(themeSwitch.parentElement).toBe(copyright.parentElement);
    expect(copyright.compareDocumentPosition(themeSwitch)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('lists a button for each channel, in the order of the design, with its link', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={allChannels} year={2027} />,
    );

    const items = chats().getAllByRole('listitem');
    expect(
      items.map((item) => [item.textContent, item.querySelector('a')?.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['KakaoTalk', 'https://pf.kakao.com/lanterndrivers.test/chat'],
      ['LINE', 'https://line.me/R/ti/p/%40lanterndrivers.test'],
      // WeChat opens the app chooser (AC15 of PCAR-152).
      ['WeChat', undefined],
      ['Zalo', 'https://zalo.me/15555550101'],
      ['Messenger', 'https://m.me/lanterndrivers.test'],
      ['Call', 'tel:+15555550102'],
    ]);
  });

  it('opens a chat app in a new tab, and a call on the same page', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={allChannels} year={2027} />,
    );

    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
    expect(screen.getByRole('link', { name: 'Call' })).not.toHaveAttribute('target');
  });

  it('AC36 a click on each chat button but WeChat, which opens the app chooser, sends generate_lead from the footer', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={allChannels} year={2027} />,
    );

    for (const link of chats().getAllByRole('link')) {
      // jsdom cannot open the link: stop it once the click has reached the link.
      link.addEventListener('click', (event) => event.preventDefault());
      fireEvent.click(link);
    }

    expect(vi.mocked(trackLead).mock.calls).toEqual([
      ['whatsapp', 'footer'],
      ['kakaotalk', 'footer'],
      ['line', 'footer'],
      ['zalo', 'footer'],
      ['messenger', 'footer'],
      ['phone', 'footer'],
    ]);
  });

  it('names the call button in the language of the page, and keeps the names of the chat apps', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={allChannels} year={2027} />,
      { locale: 'vi' },
    );

    expect(screen.getByRole('link', { name: 'Gọi điện' })).toHaveAttribute(
      'href',
      'tel:+15555550102',
    );
    expect(screen.getByRole('link', { name: 'KakaoTalk' })).toBeInTheDocument();
  });

  it('AC31 shows only the channels that have a value', () => {
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={buildContactLinks({ line: 'lanterndrivers.test' })}
        year={2027}
      />,
    );

    expect(chats().getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'WhatsApp' })).not.toBeInTheDocument();
  });

  it('AC31 has no list of chat buttons when no channel has a value', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    expect(chatList()).toBeNull();
  });

  it('AC15 has a column named "Popular routes", with a link to the page of each route, in the order given', () => {
    const routes: PopularRoute[] = [
      { slug: 'da-nang-airport-to-hoi-an', from: 'Da Nang Airport', to: 'Hoi An' },
      { slug: 'hue-to-hoi-an', from: 'Hue', to: 'Hoi An' },
    ];
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={allChannels}
        popularRoutes={routes}
        year={2027}
      />,
    );

    const column = within(screen.getByRole('contentinfo')).getByRole('navigation', {
      name: 'Popular routes',
    });
    // Its name is the aria-label as written: a name taken from the label would be its upper case in Chrome.
    expect(column).toHaveAttribute('aria-label', 'Popular routes');
    expect(within(column).getByText('Popular routes')).toBeVisible();
    const links = within(column).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Da Nang Airport to Hoi An', '/en/routes/da-nang-airport-to-hoi-an'],
      ['Hue to Hoi An', '/en/routes/hue-to-hoi-an'],
    ]);
  });

  it('AC15 writes the column and the text of each link in the language of the page', () => {
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={[]}
        popularRoutes={[
          { slug: 'san-bay-da-nang-di-hoi-an', from: 'Sân bay Đà Nẵng', to: 'Hội An' },
        ]}
        year={2027}
      />,
      { locale: 'vi' },
    );

    const column = screen.getByRole('navigation', { name: 'Tuyến phổ biến' });
    expect(within(column).getByRole('link', { name: 'Sân bay Đà Nẵng đi Hội An' })).toHaveAttribute(
      'href',
      '/vi/routes/san-bay-da-nang-di-hoi-an',
    );
  });

  it.each<[Locale, string]>([
    ['fr', 'Hue à Hoi An'],
    ['ko', 'Hue에서 Hoi An'],
    ['ja', 'HueからHoi An'],
    ['zh', 'Hue到Hoi An'],
  ])('AC15 in %s, writes the link of a route with the pattern of its language', (locale, text) => {
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={[]}
        popularRoutes={[{ slug: 'hue-to-hoi-an', from: 'Hue', to: 'Hoi An' }]}
        year={2027}
      />,
      { locale },
    );

    expect(screen.getByRole('link', { name: text })).toHaveAttribute(
      'href',
      `/${locale}/routes/hue-to-hoi-an`,
    );
  });

  it('AC15 puts the column after the brand block, and keeps the outline of the page: no heading', () => {
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={[]}
        popularRoutes={[{ slug: 'hue-to-hoi-an', from: 'Hue', to: 'Hoi An' }]}
        year={2027}
      />,
    );

    const description = screen.getByText(
      'Private cars with local drivers in Da Nang, Hoi An, Hue, Quang Tri and Quang Binh.',
    );
    const column = screen.getByRole('navigation', { name: 'Popular routes' });
    expect(description.compareDocumentPosition(column)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('AC14 has no column "Popular routes" when no route shows in the language of the page', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={[]} popularRoutes={[]} year={2027} />,
    );

    expect(footerColumns()).toEqual(['Help']);
    expect(screen.queryByText('Popular routes')).not.toBeInTheDocument();
  });

  it('AC14 has no column "Popular routes" when the layout gives no routes', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    expect(footerColumns()).toEqual(['Help']);
  });

  it('AC3 has a column named "Popular day trips", with the name of each tour linked to its page, in the order given', () => {
    const dayTrips: PopularDayTrip[] = [
      { slug: 'hue-city-tour-3-sites', name: 'Hue City Tour – 3 Sites' },
      { slug: 'hue-dmz-tour', name: 'DMZ Tour from Hue' },
    ];
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={[]}
        popularRoutes={[{ slug: 'hue-to-hoi-an', from: 'Hue', to: 'Hoi An' }]}
        popularDayTrips={dayTrips}
        year={2027}
      />,
    );

    const column = screen.getByRole('navigation', { name: 'Popular day trips' });
    expect(column).toHaveAttribute('aria-label', 'Popular day trips');
    expect(within(column).getByText('Popular day trips')).toHaveAttribute('aria-hidden', 'true');
    const links = within(column).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Hue City Tour – 3 Sites', '/en/day-trips/hue-city-tour-3-sites'],
      ['DMZ Tour from Hue', '/en/day-trips/hue-dmz-tour'],
    ]);
    // Right after "Popular routes", and the outline of the page stays the same.
    const routes = screen.getByRole('navigation', { name: 'Popular routes' });
    expect(routes.compareDocumentPosition(column)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it.each<[Locale, string]>([
    ['en', 'Popular day trips'],
    ['vi', 'Tour phổ biến'],
    ['ko', '인기 당일 투어'],
    ['zh', '热门一日游'],
    ['ja', '人気の日帰りツアー'],
    ['fr', 'Excursions populaires'],
  ])('AC3 in %s, names the column in the language of the page', (locale, name) => {
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={[]}
        popularDayTrips={[{ slug: 'hue-dmz-tour', name: 'DMZ' }]}
        year={2027}
      />,
      { locale },
    );

    const column = screen.getByRole('navigation', { name });
    expect(within(column).getByRole('link', { name: 'DMZ' })).toHaveAttribute(
      'href',
      `/${locale}/day-trips/hue-dmz-tour`,
    );
  });

  it('AC2 has no column "Popular day trips" when no tour shows in the language, and keeps "Popular routes"', () => {
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={[]}
        popularRoutes={[{ slug: 'hue-to-hoi-an', from: 'Hue', to: 'Hoi An' }]}
        popularDayTrips={[]}
        year={2027}
      />,
    );

    expect(footerColumns()).toEqual(['Popular routes', 'Help']);
    expect(screen.queryByText('Popular day trips')).not.toBeInTheDocument();
  });

  it.each<[Locale, string, string[], [string, string]]>([
    [
      'en',
      'Help',
      ['About us', 'Cars', 'Drivers', 'How booking works', 'FAQ', 'Cancellation policy', 'Contact'],
      ['Privacy policy', 'Terms'],
    ],
    [
      'vi',
      'Trợ giúp',
      [
        'Giới thiệu',
        'Đội xe',
        'Tài xế',
        'Cách đặt xe',
        'Câu hỏi thường gặp',
        'Chính sách hủy',
        'Liên hệ',
      ],
      ['Chính sách quyền riêng tư', 'Điều khoản'],
    ],
    [
      'ko',
      '도움말',
      ['회사 소개', '차량', '기사', '예약 방법', '자주 묻는 질문', '취소 정책', '문의하기'],
      ['개인정보 처리방침', '이용약관'],
    ],
    [
      'zh',
      '帮助',
      ['关于我们', '车型', '司机', '预订流程', '常见问题', '取消政策', '联系我们'],
      ['隐私政策', '服务条款'],
    ],
    [
      'ja',
      'ヘルプ',
      [
        '私たちについて',
        '車両',
        'ドライバー',
        '予約の流れ',
        'よくある質問',
        'キャンセルポリシー',
        'お問い合わせ',
      ],
      ['プライバシーポリシー', '利用規約'],
    ],
    [
      'fr',
      'Aide',
      [
        'À propos',
        'Voitures',
        'Chauffeurs',
        'Comment réserver',
        'FAQ',
        'Politique d’annulation',
        'Nous contacter',
      ],
      ['Politique de confidentialité', 'Conditions de service'],
    ],
  ])(
    'AC4 AC9 in %s, has the column "%s" with the pages that exist, and the legal links in the last row',
    (locale, help, pages, legal) => {
      renderWithProviders(
        <SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />,
        {
          locale,
        },
      );
      const column = screen.getByRole('navigation', { name: help });
      const rowsOf = (links: HTMLElement[]) =>
        links.map((link) => [link.textContent, link.getAttribute('href')]);

      expect(within(column).getByText(help)).toHaveAttribute('aria-hidden', 'true');
      expect(rowsOf(within(column).getAllByRole('link'))).toEqual([
        [pages[0], `/${locale}/about`],
        [pages[1], `/${locale}/cars`],
        [pages[2], `/${locale}/drivers`],
        [pages[3], `/${locale}/how-booking-works`],
        [pages[4], `/${locale}/faq`],
        [pages[5], `/${locale}/cancellation-policy`],
        [pages[6], `/${locale}/contact`],
      ]);
      const lastRow = screen.getByText('© 2027 Lantern Drivers').parentElement as HTMLElement;
      expect(rowsOf(within(lastRow).getAllByRole('link'))).toEqual([
        [legal[0], `/${locale}/privacy-policy`],
        [legal[1], `/${locale}/terms`],
      ]);
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    },
  );

  it('AC4 puts the column "Help" after the other columns, and the legal links after the theme switch', () => {
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={[]}
        popularRoutes={[{ slug: 'hue-to-hoi-an', from: 'Hue', to: 'Hoi An' }]}
        popularDayTrips={[{ slug: 'hue-dmz-tour', name: 'DMZ' }]}
        year={2027}
      />,
    );

    expect(footerColumns()).toEqual(['Popular routes', 'Popular day trips', 'Help']);
    expect(
      screen
        .getByRole('group', { name: 'Theme' })
        .compareDocumentPosition(screen.getByRole('link', { name: 'Terms' })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('AC9 marks the link of the page of the cars in view, and no other', () => {
    usePathname.mockReturnValue('/cars');
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);
    usePathname.mockReturnValue('/');

    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current.map((link) => link.textContent)).toEqual(['Cars']);
  });

  it('AC4 marks the link of the page in view, and no other', () => {
    usePathname.mockReturnValue('/terms');
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);
    usePathname.mockReturnValue('/');

    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Privacy policy' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(screen.getByRole('link', { name: 'Cancellation policy' })).not.toHaveAttribute(
      'aria-current',
    );
  });
});
