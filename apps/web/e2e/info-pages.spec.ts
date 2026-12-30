import { type ChildProcess } from 'node:child_process';
import { dirname } from 'node:path';

import { type APIRequestContext, expect, type Page } from '@playwright/test';

import { scanWcag } from './support/axe';
import { openHydrated } from './support/chats';
import { test } from './support/fixtures';
import {
  graphOf,
  headingsOf,
  headOf,
  htmlOf,
  linksOf,
  metaContents,
  originOf,
  sitemapUrlsOf,
  titlesOf,
} from './support/html';
import {
  cutTexts,
  keyboardPass,
  type MessageTree,
  readMessages,
  smallTargets,
} from './support/page-checks';
import {
  buildWeb,
  startStubApi,
  startWeb,
  type StubApi,
  STUB_REVALIDATE_SECRET,
  STUB_SITE_PORTS,
} from './support/stub-site';

// Epic PCAR-152 (Story PCAR-157): the Cancellation policy, the Privacy policy and the Terms (USR-INFO05), and the links
// of the footer to them (USR-HOME01.18, USR-HOME01.21). The part of each criterion that this Story builds:
// - AC1: the parts of a policy page on a desktop and on a phone, and the table of contents that jumps to a section.
// - AC2: the Markdown of the admin on /ko, with no script and no `javascript:` link.
// - AC3: the four things the Privacy policy says, in each language, and its link to Contact.
// - AC4: the column "Help" and the legal links of the footer, in each language; each link answers 200.
// - AC5: a page with no text in Japanese shows the English one with noindex, until the admin saves the Japanese one.
// - AC27: axe in the light, the dark and the Christmas theme; at 390 px in the six languages, no sideways scroll, no cut
//   text and touch targets of 44 px.
// - AC28: the title, meta description, canonical, hreflang, Open Graph, JSON-LD and sitemap of the SEO section.
// - AC31: the drafts of the three pages in the six languages say the business terms of the SPEC.
// Epic PCAR-154 (Story PCAR-181) adds the last section of the Privacy policy, about the drivers (USR-INFO05.5):
// - AC10: the section in each language. DriversSectionMigrationTest of the api covers the page saved in the admin.
// - AC18: axe on the header, the mobile menu, the footer and the Privacy policy, in the light, dark and Christmas theme.
// - AC9: the cars and the drivers in the column "Help"; the main menu is in main-menu.spec.ts.
// NFR4: 500 with noindex while the web has never read a page, and the last good text when the api then fails.
//
// The tests that read the indexing flag, or that need an api with chosen texts, are tagged @local.

const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;
const API_URL = `http://localhost:${3001 + OFFSET}`;

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
type Locale = (typeof LOCALES)[number];
const POLICIES = ['cancellation-policy', 'privacy-policy', 'terms'] as const;
type Policy = (typeof POLICIES)[number];
/** The links of the column "Help", in its order. */
const HELP_PAGES = [
  'about',
  'cars',
  'drivers',
  'how-booking-works',
  'faq',
  'cancellation-policy',
  'contact',
] as const;

/** The names of the pages of the cars and the drivers in the main menu and in "Help" (AC9 of PCAR-154). */
const FLEET_NAMES: Readonly<Record<Locale, readonly [cars: string, drivers: string]>> = {
  en: ['Cars', 'Drivers'],
  vi: ['Đội xe', 'Tài xế'],
  fr: ['Voitures', 'Chauffeurs'],
  ko: ['차량', '기사'],
  ja: ['車両', 'ドライバー'],
  zh: ['车型', '司机'],
};

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The language tag of a locale, in `<html lang>` and in hreflang. */
const tagOf = (locale: Locale) => (locale === 'zh' ? 'zh-Hans' : locale);

/** The strings of USR-INFO05 in the SEO section of the SPEC, word for word. */
const SEO = {
  en: {
    'cancellation-policy': {
      title: 'Cancellation policy for private car rides',
      description:
        'Private car cancellation policy: change or cancel free up to 24 hours before pickup. See what happens if you cancel later or miss your driver. Message us.',
      h1: 'Cancellation policy for private car rides',
      h2: ['Free cancellation', 'Late cancellation', 'Changing a booking', 'No-show'],
    },
    'privacy-policy': {
      title: 'Privacy policy for our website and chats',
      description:
        'Privacy policy: how this website uses Google Analytics and Google Ads, what the map and cookies do, and what stays in your chat app. Read it, or ask us.',
      h1: 'Privacy policy',
      h2: [
        'What we measure',
        'Cookies and visitors in Europe',
        'The map on our Contact page',
        'Chat apps and your messages',
        'Our drivers',
      ],
    },
    terms: {
      title: 'Terms of service for private car bookings',
      description:
        'Terms of service for booking a private car with driver in Central Vietnam: prices, payment, changes and what we each agree to. Read them before you book.',
      h1: 'Terms of service',
      h2: [
        'Booking a car',
        'Price and payment',
        'Changes and cancellation',
        'On the day of your trip',
      ],
    },
  },
  vi: {
    'cancellation-policy': {
      title: 'Chính sách hủy chuyến xe riêng có tài xế',
      description:
        'Chính sách hủy chuyến xe riêng: đổi hoặc hủy miễn phí tới 24 giờ trước giờ đón. Xem cách xử lý khi hủy muộn hay lỡ hẹn tài xế, rồi nhắn cho chúng tôi.',
      h1: 'Chính sách hủy chuyến xe riêng',
      h2: ['Hủy miễn phí', 'Hủy muộn hơn', 'Đổi chuyến', 'Khi khách không đến'],
    },
    'privacy-policy': {
      title: 'Chính sách quyền riêng tư của trang web',
      description:
        'Chính sách quyền riêng tư: trang web dùng Google Analytics và Google Ads ra sao, bản đồ và cookie làm gì, tin nhắn của bạn nằm ở đâu. Đọc hoặc hỏi chúng tôi.',
      h1: 'Chính sách quyền riêng tư',
      h2: [
        'Chúng tôi đo những gì',
        'Cookie và khách ở châu Âu',
        'Bản đồ ở trang Liên hệ',
        'App chat và tin nhắn của bạn',
        'Tài xế của chúng tôi',
      ],
    },
    terms: {
      title: 'Điều khoản đặt xe riêng có tài xế',
      description:
        'Điều khoản đặt xe riêng có tài xế ở miền Trung: giá, thanh toán, đổi chuyến và trách nhiệm của hai bên. Đọc trước khi đặt, còn gì chưa rõ hãy hỏi chúng tôi.',
      h1: 'Điều khoản đặt xe riêng',
      h2: ['Đặt xe', 'Giá và thanh toán', 'Đổi và hủy chuyến', 'Ngày đi'],
    },
  },
} as const;

/** The strings of the footer and of the page in `design.md`, word for word. */
const COPY: Record<
  Locale,
  {
    help: string;
    guides: readonly [about: string, howBookingWorks: string, faq: string];
    names: Record<Policy, string>;
    contents: string;
    homeName: string;
  }
> = {
  en: {
    help: 'Help',
    guides: ['About us', 'How booking works', 'FAQ'],
    names: {
      'cancellation-policy': 'Cancellation policy',
      'privacy-policy': 'Privacy policy',
      terms: 'Terms',
    },
    contents: 'On this page',
    homeName: 'Home',
  },
  vi: {
    help: 'Trợ giúp',
    guides: ['Giới thiệu', 'Cách đặt xe', 'Câu hỏi thường gặp'],
    names: {
      'cancellation-policy': 'Chính sách hủy',
      'privacy-policy': 'Chính sách quyền riêng tư',
      terms: 'Điều khoản',
    },
    contents: 'Trong trang này',
    homeName: 'Trang chủ',
  },
  ko: {
    help: '도움말',
    guides: ['회사 소개', '예약 방법', '자주 묻는 질문'],
    names: {
      'cancellation-policy': '취소 정책',
      'privacy-policy': '개인정보 처리방침',
      terms: '이용약관',
    },
    contents: '이 페이지의 내용',
    homeName: '홈',
  },
  zh: {
    help: '帮助',
    guides: ['关于我们', '预订流程', '常见问题'],
    names: { 'cancellation-policy': '取消政策', 'privacy-policy': '隐私政策', terms: '服务条款' },
    contents: '本页内容',
    homeName: '首页',
  },
  ja: {
    help: 'ヘルプ',
    guides: ['私たちについて', '予約の流れ', 'よくある質問'],
    names: {
      'cancellation-policy': 'キャンセルポリシー',
      'privacy-policy': 'プライバシーポリシー',
      terms: '利用規約',
    },
    contents: 'このページの内容',
    homeName: 'ホーム',
  },
  fr: {
    help: 'Aide',
    guides: ['À propos', 'Comment réserver', 'FAQ'],
    names: {
      'cancellation-policy': 'Politique d’annulation',
      'privacy-policy': 'Politique de confidentialité',
      terms: 'Conditions de service',
    },
    contents: 'Sur cette page',
    homeName: 'Accueil',
  },
};

/** The name of the Contact page in the footer (Story PCAR-159). */
const CONTACT_NAMES: Record<Locale, string> = {
  en: 'Contact',
  vi: 'Liên hệ',
  ko: '문의하기',
  zh: '联系我们',
  ja: 'お問い合わせ',
  fr: 'Nous contacter',
};

/** What the Privacy policy says of the visitors in Europe, and that the web has no account and no form (AC3). */
const PRIVACY: Record<Locale, { europe: RegExp; noAccount: RegExp }> = {
  en: {
    europe: /European Economic Area.*United Kingdom.*Switzerland/,
    noAccount: /no accounts and no forms that send us data/,
  },
  vi: {
    europe: /Khu vực Kinh tế châu Âu.*Vương quốc Anh.*Thụy Sĩ/,
    noAccount: /không có tài khoản, và không có form nào gửi dữ liệu/,
  },
  ko: { europe: /유럽경제지역.*영국.*스위스/, noAccount: /계정이 없고.*양식도 없습니다/ },
  zh: { europe: /欧洲经济区.*英国.*瑞士/, noAccount: /没有账户，也没有向我们发送数据的表单/ },
  ja: { europe: /欧州経済領域.*英国.*スイス/, noAccount: /アカウントはなく.*フォームもありません/ },
  fr: {
    europe: /Espace économique européen.*Royaume-Uni.*Suisse/,
    noAccount: /ni compte ni formulaire/,
  },
};

/**
 * The last section of the Privacy policy (AC10): its heading, and what it says of the driver who agreed. A page saved in
 * the admin before the section came has it only once the owner pastes it.
 */
const DRIVERS_SECTION: Record<Locale, { heading: string; agreed: string }> = {
  en: { heading: 'Our drivers', agreed: 'only when the driver has agreed' },
  vi: { heading: 'Tài xế của chúng tôi', agreed: 'khi người đó đã đồng ý' },
  ko: { heading: '저희 기사', agreed: '기사 본인이 동의한 경우에만' },
  zh: { heading: '我们的司机', agreed: '只有在司机本人同意后' },
  ja: { heading: 'ドライバーについて', agreed: '本人が同意した場合にのみ' },
  fr: { heading: 'Nos chauffeurs', agreed: 'que si celui-ci a donné son accord' },
};

/** Whether the page scrolls sideways. */
const scrollsSideways = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );

/** The text of the article of a page, as the visitor reads it. */
async function articleOf(page: Page, path: string): Promise<string> {
  const response = await page.goto(path);
  expect(response?.status(), path).toBe(200);
  return page.getByRole('article').innerText();
}

test.describe('the pages of the policies on the api the web reads', () => {
  // The dev server compiles each page on its first request.
  test.describe.configure({ timeout: 120_000 });

  test('AC1 at 1440 px, the Cancellation policy has its breadcrumb, one H1, its date, the links between the policies, its contents and the way to Contact', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const response = await page.goto('/en/cancellation-policy');
    expect(response?.status()).toBe(200);
    const main = page.getByRole('main');

    const breadcrumb = main.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(breadcrumb.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/en');
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('Cancellation policy');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(main.getByText(/^Last updated: /)).toBeVisible();

    const policies = main.getByRole('navigation', { name: 'Policies' });
    await expect(policies.getByRole('link')).toHaveText([
      'Cancellation policy',
      'Privacy policy',
      'Terms',
    ]);
    await expect(policies.locator('[aria-current="page"]')).toHaveText(['Cancellation policy']);

    const sections = await page.getByRole('article').getByRole('heading', { level: 2 }).all();
    const contents = main.getByRole('navigation', { name: 'On this page' });
    await expect(contents).toBeVisible();
    expect(sections.length).toBeGreaterThanOrEqual(3);
    await expect(contents.getByRole('link')).toHaveText(
      await Promise.all(sections.map((section) => section.innerText())),
    );
    await expect(main.getByRole('link', { name: 'Contact us', exact: true })).toHaveAttribute(
      'href',
      '/en/contact',
    );
  });

  test('AC1 a line of the table of contents goes to its section', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/en/cancellation-policy');

    const line = page.getByRole('navigation', { name: 'On this page' }).getByRole('link').nth(2);
    const title = await line.innerText();
    await line.click();

    await expect(page).toHaveURL(/\/en\/cancellation-policy#.+/);
    await expect(
      page.getByRole('article').getByRole('heading', { level: 2, name: title }),
    ).toBeInViewport();
  });

  test('AC1 at 390 px there is no table of contents, and the page does not scroll sideways', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en/cancellation-policy');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'On this page' })).toHaveCount(0);
    expect(await scrollsSideways(page)).toBe(false);
  });

  for (const locale of LOCALES) {
    test(`AC1 the date of /${locale} is written as its language does, with its day in the time element`, async ({
      page,
    }) => {
      await page.goto(`/${locale}/cancellation-policy`);
      const time = page.getByRole('main').locator('time');
      const day = (await time.getAttribute('datetime')) ?? '';

      expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      await expect(time).toHaveText(
        new Intl.DateTimeFormat(tagOf(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(
          new Date(`${day}T00:00:00Z`),
        ),
      );
    });

    test(`AC3 the Privacy policy of /${locale} tells of Google Analytics and Google Ads, the cookies in Europe, the map and the chat apps, with a link to Contact`, async ({
      page,
    }) => {
      const text = await articleOf(page, `/${locale}/privacy-policy`);

      expect(text).toContain('Google Analytics');
      expect(text).toContain('Google Ads');
      expect(text).toMatch(PRIVACY[locale].europe);
      expect(text).toContain('Google Maps');
      expect(text).toMatch(PRIVACY[locale].noAccount);
      await expect(page.getByRole('article').locator(`a[href="/${locale}/contact"]`)).toHaveCount(
        1,
      );
    });

    test(`AC10 the Privacy policy of /${locale} ends with the section about the drivers, also in its table of contents`, async ({
      page,
    }) => {
      const { heading, agreed } = DRIVERS_SECTION[locale];
      await page.setViewportSize(DESKTOP);
      await page.goto(`/${locale}/privacy-policy`);
      const article = page.getByRole('article');

      await expect(article.getByRole('heading', { level: 2 }).last()).toHaveText(heading);
      await expect(article.getByRole('heading', { level: 2, name: heading })).toHaveCount(1);
      await expect(article.getByRole('heading', { name: heading }).locator('~ *')).toHaveCount(1);
      await expect(article.getByRole('paragraph').last()).toContainText(agreed);
      const contents = page.getByRole('navigation', { name: COPY[locale].contents });
      await expect(contents.getByRole('link').last()).toHaveText(heading);
    });

    test(`AC4 the footer of /${locale} has the column "Help" and the legal links in its language, and each link answers 200`, async ({
      page,
      request,
    }) => {
      const { help, guides, names } = COPY[locale];
      const [about, ...otherGuides] = guides;
      await page.goto(`/${locale}`);
      const footer = page.getByRole('contentinfo');

      const links = footer.getByRole('navigation', { name: help, exact: true }).getByRole('link');
      await expect(links).toHaveText([
        about,
        // The cars and the drivers (AC9 of PCAR-154).
        ...FLEET_NAMES[locale],
        ...otherGuides,
        names['cancellation-policy'],
        CONTACT_NAMES[locale],
      ]);
      for (const [index, page] of HELP_PAGES.entries()) {
        await expect(links.nth(index)).toHaveAttribute('href', `/${locale}/${page}`);
      }
      for (const policy of ['privacy-policy', 'terms'] as const) {
        await expect(
          footer.getByRole('link', { name: names[policy], exact: true }),
        ).toHaveAttribute('href', `/${locale}/${policy}`);
      }
      for (const linked of [...HELP_PAGES, 'privacy-policy', 'terms']) {
        const response = await request.get(`/${locale}/${linked}`, { maxRedirects: 0 });
        expect(response.status(), linked).toBe(200);
      }
    });

    test(`AC31 the drafts of /${locale} say the terms of the SPEC: 24 hours, 30 and 60 minutes, cash in VND or USD`, async ({
      page,
    }) => {
      const cancellation = await articleOf(page, `/${locale}/cancellation-policy`);
      for (const amount of ['24', '30', '60']) expect(cancellation).toContain(amount);

      const terms = await articleOf(page, `/${locale}/terms`);
      for (const amount of ['24', '30', '60']) expect(terms).toContain(amount);
      // The Chinese text writes the names of the currencies.
      expect(terms).toMatch(/VND|越南盾/);
      expect(terms).toMatch(/USD|美元/);
    });
  }

  test('AC4 the footer marks the link of the page in view, on that page only', async ({ page }) => {
    await page.goto('/en/terms');
    await expect(page.getByRole('contentinfo').locator('[aria-current="page"]')).toHaveText([
      'Terms',
    ]);

    await page.goto('/en');
    await expect(page.getByRole('contentinfo').locator('[aria-current="page"]')).toHaveCount(0);
  });
});

test.describe('the SEO of the policies on the drafts @local', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const locale of ['en', 'vi'] as const) {
    for (const policy of POLICIES) {
      test(`AC28 /${locale}/${policy} has the title, meta description, H1 and H2 of the SPEC, and no noindex`, async ({
        request,
      }) => {
        const { status, html } = await htmlOf(request, `/${locale}/${policy}`);
        const head = headOf(html);
        const { title, description, h1, h2 } = SEO[locale][policy];

        expect(status).toBe(200);
        expect(titlesOf(head)).toEqual([`${title} · Lantern Drivers`]);
        expect(metaContents(head, 'description')).toEqual([description]);
        expect(metaContents(head, 'og:title')).toEqual([title]);
        expect(metaContents(head, 'og:description')).toEqual([description]);
        expect(metaContents(head, 'robots').join()).not.toContain('noindex');
        const headings = headingsOf(html);
        expect(headings.filter(({ level }) => level === 1).map(({ text }) => text)).toEqual([h1]);
        expect(headings.filter(({ level }) => level === 2).map(({ text }) => text)).toEqual(h2);
      });
    }

    test(`AC28 /${locale}/cancellation-policy has one JSON-LD: Organization, WebSite, WebPage and a breadcrumb of two steps`, async ({
      request,
      baseURL,
    }) => {
      const origin = originOf(baseURL);
      const url = `${origin}/${locale}/cancellation-policy`;
      const graph = graphOf((await htmlOf(request, `/${locale}/cancellation-policy`)).html);
      const { title, description } = SEO[locale]['cancellation-policy'];

      expect(graph.map((node) => node['@type'])).toEqual([
        'Organization',
        'WebSite',
        'WebPage',
        'BreadcrumbList',
      ]);
      expect(graph[2]).toMatchObject({
        url,
        name: title,
        description,
        inLanguage: locale,
        breadcrumb: { '@id': `${url}#breadcrumb` },
      });
      expect(graph[3]).toMatchObject({
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { position: 1, name: COPY[locale].homeName, item: `${origin}/${locale}` },
          { position: 2, name: COPY[locale].names['cancellation-policy'], item: url },
        ],
      });
      expect(JSON.stringify(graph)).not.toMatch(/FAQPage|aggregateRating|"review"/);
    });
  }

  test('AC28 each version of the three pages has its own title and description, its lang, its canonical, its hreflang and its URL in Open Graph', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const titles: string[] = [];
    const descriptions: string[] = [];
    for (const policy of POLICIES) {
      const versions = {
        ...Object.fromEntries(
          LOCALES.map((locale) => [tagOf(locale), `${origin}/${locale}/${policy}`]),
        ),
        'x-default': `${origin}/en/${policy}`,
      };
      for (const locale of LOCALES) {
        const url = `${origin}/${locale}/${policy}`;
        const { status, html } = await htmlOf(request, `/${locale}/${policy}`);
        const head = headOf(html);

        expect(status, url).toBe(200);
        expect(html, url).toMatch(new RegExp(`<html[^>]* lang="${tagOf(locale)}"`));
        expect(linksOf(head), url).toEqual({ canonical: [url], hreflang: versions });
        expect(metaContents(head, 'og:url'), url).toEqual([url]);
        expect(metaContents(head, 'og:image'), url).toHaveLength(1);
        titles.push(...titlesOf(head));
        descriptions.push(...metaContents(head, 'description'));
      }
    }

    expect(new Set(titles).size).toBe(POLICIES.length * LOCALES.length);
    expect(new Set(descriptions).size).toBe(POLICIES.length * LOCALES.length);
  });

  test('AC28 the sitemap has the three pages in the six languages, each with its versions and x-default', async ({
    request,
    baseURL,
  }) => {
    const origin = originOf(baseURL);
    const { status, html: xml } = await htmlOf(request, '/sitemap.xml');
    expect(status).toBe(200);
    const urls = sitemapUrlsOf(xml);

    for (const policy of POLICIES) {
      const pages = urls.filter(({ loc }) => loc.endsWith(`/${policy}`));
      expect(pages.map(({ loc }) => loc)).toEqual(
        LOCALES.map((locale) => `${origin}/${locale}/${policy}`),
      );
      for (const { loc, links } of pages) {
        expect(links, loc).toEqual({
          ...Object.fromEntries(
            LOCALES.map((locale) => [tagOf(locale), `${origin}/${locale}/${policy}`]),
          ),
          'x-default': `${origin}/en/${policy}`,
        });
      }
    }
  });
});

// A web of its own on a stub api, with the indexing flag on: the steps below run in order on the same server. The stub
// answers the information pages and the holiday theme as the test chooses, from the drafts of the api this machine
// starts, and passes every other request on to that api.
const PORTS = STUB_SITE_PORTS.infoPages;
const WEB_URL = `http://localhost:${PORTS.web}`;

/** An answer of `GET /api/v1/info-pages/{page}?locale=`. */
interface InfoPage {
  page: string;
  locale: string;
  contentLocale: string;
  locales: string[];
  title: string;
  seoDescription: string;
  body: string;
}

/** The text of AC2: every part of Markdown the page draws, an HTML tag, and a link that must not become one. */
const AC2_BODY = [
  'A first paragraph with **bold words**.',
  '',
  '## Section of the test',
  '',
  '### Smaller title',
  '',
  '- one item',
  '- another item',
  '',
  '> A quoted line',
  '',
  'Write to [our contact page](/contact).',
  '',
  '<script>window.injected = true</script>',
  '',
  '[a trap](javascript:window.injected=true)',
].join('\n');

test.describe('the policies on a stub api with the indexing flag on @local', () => {
  test.describe.configure({ mode: 'serial', timeout: 600_000 });

  let api: StubApi | undefined;
  let web: ChildProcess | undefined;
  const drafts = new Map<string, InfoPage>();

  /** The draft of a page in a language, as the api of this machine answers it. */
  function draftOf(locale: string, page: string): InfoPage {
    const draft = drafts.get(`${page}/${locale}`);
    if (!draft) throw new Error(`no draft of ${page} in ${locale}`);
    return draft;
  }

  /** The drafts, without the Japanese text of the Cancellation policy: the api answers the English one (AC5). */
  function withNoJapaneseCancellation(locale: string, page: string): InfoPage {
    const draft = draftOf(locale, page);
    if (page !== 'cancellation-policy') return draft;
    const inLocales = draft.locales.filter((code) => code !== 'ja');
    return locale === 'ja'
      ? { ...draftOf('en', page), locale, contentLocale: 'en', locales: inLocales }
      : { ...draft, locales: inLocales };
  }

  const settingsWith = (holidayTheme: 'default' | 'christmas') => ({
    brandName: 'Lantern Drivers',
    holidayTheme,
    contactChannels: { whatsapp: '15555550100', phone: '15555550102' },
    updatedAt: '2026-12-26T10:00:00Z',
  });

  test.beforeAll(async () => {
    const testInfo = test.info();
    testInfo.setTimeout(900_000);
    for (const page of ['about', 'how-booking-works', ...POLICIES]) {
      for (const locale of LOCALES) {
        const response = await fetch(`${API_URL}/api/v1/info-pages/${page}?locale=${locale}`);
        expect(response.status, `${page} in ${locale}`).toBe(200);
        drafts.set(`${page}/${locale}`, (await response.json()) as InfoPage);
      }
    }
    const webDir = dirname(testInfo.project.testDir);
    api = await startStubApi(PORTS.api, API_URL);
    api.setMode({ kind: 'answer', body: settingsWith('default') });
    api.setInfoPageMode({ kind: 'hang' });
    await buildWeb(webDir);
    web = await startWeb(webDir, PORTS, { SITE_INDEXING: 'true' });
  });

  test.afterAll(async () => {
    web?.kill();
    await api?.close();
  });

  /** Calls the webhook of the web as the api does after a change, with the tag of what changed. */
  async function revalidate(request: APIRequestContext, tag: string): Promise<void> {
    const webhook = await request.post(`${WEB_URL}/api/revalidate`, {
      headers: { authorization: `Bearer ${STUB_REVALIDATE_SECRET}` },
      data: { tags: [tag] },
    });
    expect(webhook.status()).toBe(200);
  }

  /** The locales of the Cancellation policy in the sitemap, by the first part of their path. */
  async function cancellationLocalesOf(request: APIRequestContext): Promise<string[]> {
    const { status, html: xml } = await htmlOf(request, `${WEB_URL}/sitemap.xml`);
    expect(status).toBe(200);
    return sitemapUrlsOf(xml)
      .filter(({ loc }) => loc.endsWith('/cancellation-policy'))
      .map(({ loc }) => new URL(loc).pathname.split('/')[1] ?? '');
  }

  test('NFR4 answers 500 with noindex while the web has never read a policy, and the home page answers 200 with "Help"', async ({
    request,
  }) => {
    const { status, html } = await htmlOf(request, `${WEB_URL}/en/terms`);
    expect(status).toBe(500);
    expect(html).toMatch(/<meta name="robots" content="[^"]*noindex/);

    const home = await htmlOf(request, `${WEB_URL}/en`);
    expect(home.status).toBe(200);
    expect(home.html).toContain('href="/en/cancellation-policy"');
  });

  test('AC2 the Markdown of the admin shows on /ko with its parts, its Contact link in Korean, and no script or javascript: link', async ({
    page,
    request,
  }) => {
    api?.setInfoPageMode({
      kind: 'answer',
      bodyOf: (locale, code) =>
        code === 'terms' ? { ...draftOf(locale, code), body: AC2_BODY } : draftOf(locale, code),
    });
    await revalidate(request, 'info-pages');
    await expect
      .poll(async () => (await htmlOf(request, `${WEB_URL}/ko/terms`)).html, { timeout: 30_000 })
      .toContain('Section of the test');

    // In the HTML of the server, so also with no JavaScript.
    const { html } = await htmlOf(request, `${WEB_URL}/ko/terms`);
    expect(html).toContain('&lt;script&gt;window.injected = true&lt;/script&gt;');
    expect(html).not.toContain('<script>window.injected');
    expect(html).not.toMatch(/href="javascript:/i);

    await page.goto(`${WEB_URL}/ko/terms`);
    const article = page.getByRole('article');
    await expect(
      article.getByRole('heading', { level: 2, name: 'Section of the test' }),
    ).toBeVisible();
    await expect(article.getByRole('heading', { level: 3, name: 'Smaller title' })).toBeVisible();
    await expect(article.locator('strong')).toHaveText('bold words');
    await expect(article.getByRole('listitem')).toHaveText(['one item', 'another item']);
    await expect(article.getByRole('blockquote')).toHaveText('A quoted line');
    await expect(article.getByRole('link', { name: 'our contact page' })).toHaveAttribute(
      'href',
      '/ko/contact',
    );
    await expect(article.getByRole('link')).toHaveCount(1);
    await expect(article).toContainText('<script>window.injected = true</script>');
    await expect(article).toContainText('a trap');
    expect(await page.evaluate(() => 'injected' in window)).toBe(false);
  });

  test('AC5 a policy with no Japanese text answers 200 on /ja with the English text in lang="en", inside the Japanese page', async ({
    page,
    request,
  }) => {
    api?.setInfoPageMode({ kind: 'answer', bodyOf: withNoJapaneseCancellation });
    await revalidate(request, 'info-pages');
    await expect
      .poll(async () => (await htmlOf(request, `${WEB_URL}/ja/cancellation-policy`)).html, {
        timeout: 30_000,
      })
      .toContain('Free cancellation');

    await page.setViewportSize(DESKTOP);
    const response = await page.goto(`${WEB_URL}/ja/cancellation-policy`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      SEO.en['cancellation-policy'].h1,
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('article')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('navigation', { name: COPY.ja.contents })).toBeVisible();
    await expect(
      page.getByRole('contentinfo').getByRole('navigation', { name: COPY.ja.help }),
    ).toBeVisible();
  });

  test('AC5 the Japanese version is noindex with no canonical, hreflang or page in its JSON-LD, and is in no sitemap or hreflang', async ({
    request,
  }) => {
    const { html } = await htmlOf(request, `${WEB_URL}/ja/cancellation-policy`);
    const head = headOf(html);
    expect(metaContents(head, 'robots')).toEqual(['noindex, follow']);
    expect(linksOf(head)).toEqual({ canonical: [], hreflang: {} });
    expect(graphOf(html).map((node) => node['@type'])).toEqual(['Organization', 'WebSite']);

    const english = headOf((await htmlOf(request, `${WEB_URL}/en/cancellation-policy`)).html);
    expect(metaContents(english, 'robots')).toEqual([]);
    expect(Object.keys(linksOf(english).hreflang).sort()).toEqual(
      ['en', 'fr', 'ko', 'vi', 'x-default', 'zh-Hans'].sort(),
    );
    expect(await cancellationLocalesOf(request)).toEqual(['en', 'vi', 'ko', 'zh', 'fr']);
  });

  test('AC5 within 30 seconds of the first Japanese text, the page shows it, loses noindex and joins the sitemap and hreflang', async ({
    request,
  }) => {
    api?.setInfoPageMode({ kind: 'answer', bodyOf: draftOf });
    await revalidate(request, 'info-pages');

    await expect
      .poll(
        async () => {
          const head = headOf((await htmlOf(request, `${WEB_URL}/ja/cancellation-policy`)).html);
          return metaContents(head, 'robots').length;
        },
        { timeout: 30_000, intervals: [1_000] },
      )
      .toBe(0);
    const { html } = await htmlOf(request, `${WEB_URL}/ja/cancellation-policy`);
    const title = headingsOf(html).find(({ level }) => level === 1)?.text;
    expect(title).toBe(draftOf('ja', 'cancellation-policy').title);
    expect(linksOf(headOf(html)).hreflang.ja).toBe(`${WEB_URL}/ja/cancellation-policy`);
    expect(await cancellationLocalesOf(request)).toEqual([...LOCALES]);
  });

  test('NFR4 keeps the last good text of a policy when the api then fails', async ({ request }) => {
    api?.setInfoPageMode({ kind: 'answer', bodyOf: () => null });
    await revalidate(request, 'info-pages');
    // The first request after the webhook may still serve the text it had: read the page twice.
    await htmlOf(request, `${WEB_URL}/ja/cancellation-policy`);
    const { status, html } = await htmlOf(request, `${WEB_URL}/ja/cancellation-policy`);

    expect(status).toBe(200);
    expect(html).toContain(draftOf('ja', 'cancellation-policy').title);

    api?.setInfoPageMode({ kind: 'answer', bodyOf: draftOf });
    await revalidate(request, 'info-pages');
  });

  test('AC28 the ko, zh, ja and fr titles are the strings of the web, joined to the brand', async ({
    request,
  }) => {
    const webDir = dirname(test.info().project.testDir);
    for (const locale of ['ko', 'zh', 'ja', 'fr'] as const) {
      const pages = readMessages(webDir, locale).InfoPages as MessageTree;
      const metaTitles = pages.metaTitle as Record<Policy, string>;
      for (const policy of POLICIES) {
        const { html } = await htmlOf(request, `${WEB_URL}/${locale}/${policy}`);
        expect(titlesOf(headOf(html))).toEqual([`${metaTitles[policy]} · Lantern Drivers`]);
      }
    }
  });

  for (const { holiday, mode } of [
    { holiday: 'default', mode: 'light' },
    { holiday: 'default', mode: 'dark' },
    { holiday: 'christmas', mode: 'light' },
    { holiday: 'christmas', mode: 'dark' },
  ] as const) {
    test(`AC27 axe finds no violation on the three pages, ${holiday} ${mode}, on a phone and a desktop`, async ({
      page,
      request,
    }) => {
      api?.setMode({ kind: 'answer', body: settingsWith(holiday) });
      await revalidate(request, 'holiday-theme');
      await expect
        .poll(async () => (await htmlOf(request, `${WEB_URL}/en`)).html, {
          timeout: 30_000,
          intervals: [1_000],
        })
        .toMatch(new RegExp(`<html[^>]*\\sdata-holiday="${holiday}"`));

      await page.emulateMedia({ colorScheme: mode });
      for (const viewport of [PHONE, DESKTOP]) {
        await page.setViewportSize(viewport);
        for (const policy of POLICIES) {
          await page.goto(`${WEB_URL}/en/${policy}`);
          await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
          await expect(page.locator('html')).toHaveAttribute('data-holiday', holiday);
          const { violations } = await scanWcag(page);
          expect(
            violations.map(({ id, nodes }) => ({
              rule: id,
              targets: nodes.map((node) => node.target.join(' ')),
            })),
            `${policy} at ${viewport.width} px`,
          ).toEqual([]);
        }
      }
    });
  }

  for (const holiday of ['default', 'christmas'] as const) {
    test(`AC18 axe finds no violation in the header, the footer, the Privacy policy and the open mobile menu, ${holiday} theme, light and dark`, async ({
      page,
      request,
    }) => {
      api?.setMode({ kind: 'answer', body: settingsWith(holiday) });
      await revalidate(request, 'holiday-theme');
      await expect
        .poll(async () => (await htmlOf(request, `${WEB_URL}/en/privacy-policy`)).html, {
          timeout: 30_000,
          intervals: [1_000],
        })
        .toMatch(new RegExp(`<html[^>]*\\sdata-holiday="${holiday}"`));

      for (const mode of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: mode });
        // 1000 px: the bar with the four items and "Chat with us" as an icon only.
        for (const viewport of [PHONE, { width: 1000, height: 800 }, DESKTOP]) {
          await page.setViewportSize(viewport);
          await openHydrated(page, `${WEB_URL}/en/privacy-policy`);
          await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
          expect((await scanWcag(page)).violations, `${mode} at ${viewport.width} px`).toEqual([]);
        }

        await page.setViewportSize(PHONE);
        await page.getByRole('banner').getByRole('button', { name: 'Open menu' }).click();
        const menu = page.getByRole('dialog', { name: 'Menu' });
        await expect(menu.getByRole('link', { name: 'Drivers', exact: true })).toBeVisible();
        await expect(menu).toHaveCSS('opacity', '1');
        expect((await scanWcag(page)).violations, `the open menu, ${mode}`).toEqual([]);
      }
    });
  }

  for (const locale of LOCALES) {
    test(`AC27 at 390 px, the three pages of /${locale} do not scroll sideways, cut no text and have touch targets of 44 px`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      for (const policy of POLICIES) {
        await page.goto(`${WEB_URL}/${locale}/${policy}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect.soft(await scrollsSideways(page), policy).toBe(false);
        expect.soft(await cutTexts(page), policy).toEqual([]);
        // A link inside a sentence is as high as its line (WCAG 2.5.8): only the controls around the text count.
        const inText = await page.locator('article a').allInnerTexts();
        const small = await smallTargets(page);
        expect
          .soft(
            small.filter(({ name }) => !inText.includes(name)),
            policy,
          )
          .toEqual([]);
      }
    });
  }

  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC27 at ${viewport.width} px, the keyboard reaches every control of a policy, with a focus ring`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`${WEB_URL}/en/cancellation-policy`);
      await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
        timeout: 30_000,
      });
      const { withoutRing, unreached } = await keyboardPass(page);
      expect.soft(unreached).toEqual([]);
      expect.soft(withoutRing).toEqual([]);
    });
  }
});
