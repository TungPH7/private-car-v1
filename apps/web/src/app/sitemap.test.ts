// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from 'vitest';

import sitemap from '~/app/sitemap';
import { type Locale, locales } from '~/config/i18n';
import { type DriverListResponse } from '~/lib/fleet/driver-schema';
import { type FaqResponse } from '~/lib/info-pages/faq-schema';
import {
  type InfoPageCode,
  infoPageCodes,
  type InfoPageResponse,
} from '~/lib/info-pages/info-page-schema';
import {
  type LocalizedSlug,
  type RouteListResponse,
  type RouteSummary,
} from '~/lib/routes/route-schema';
import {
  type HourlyPackagesResponse,
  type TourListResponse,
  type TourSummary,
} from '~/lib/tours/tour-schema';
import { DEMO_AN } from '~/testing/drivers';

// next-intl's createNavigation imports next/navigation, which Vitest cannot resolve: a faithful stub of getPathname, as
// in alternates.test.ts (localePrefix 'always').
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    href === '/' ? `/${locale}` : `/${locale}${href}`,
}));

// connection() needs the request scope of a Next server: here every call is a request.
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));

// The visible routes of each language, as the cache of the web gives them (Epic PCAR-52, plan "Dữ liệu tuyến trên web").
const getRouteList = vi.hoisted(() =>
  vi.fn<(locale: Locale) => Promise<RouteListResponse | null>>(),
);
vi.mock('~/lib/routes/get-route-list', () => ({ getRouteList }));

// The visible day trips of each language, as the cache of the web gives them (Epic PCAR-104, plan "Dữ liệu tour trên
// web"). Every test of the routes runs with no tour, so the sitemap has no list of day trips there.
const getTourList = vi.hoisted(() => vi.fn<(locale: Locale) => Promise<TourListResponse | null>>());
vi.mock('~/lib/tours/get-tour-list', () => ({ getTourList }));

// The hourly packages, the same in every language. Every other test runs with none, so with no page of the hourly car
// hire in the sitemap.
const getHourlyPackages = vi.hoisted(() => vi.fn<() => Promise<HourlyPackagesResponse | null>>());
vi.mock('~/lib/tours/get-hourly-packages', () => ({ getHourlyPackages }));

// The information pages, as the cache of the web gives them (Epic PCAR-152). Every other test runs with a text in all
// six languages; `urlsOfLists()` leaves their URLs out.
const getInfoPage = vi.hoisted(() =>
  vi.fn<(page: InfoPageCode, locale: Locale) => Promise<InfoPageResponse | null>>(),
);
vi.mock('~/lib/info-pages/get-info-page', () => ({ getInfoPage }));

// The questions of the FAQ, in the same way.
const getFaq = vi.hoisted(() => vi.fn<(locale: Locale) => Promise<FaqResponse | null>>());
vi.mock('~/lib/info-pages/get-faq', () => ({ getFaq }));

// The drivers who show, the same in every language (Epic PCAR-154). Every other test runs with none, so with no page of
// the drivers in the sitemap.
const getDrivers = vi.hoisted(() =>
  vi.fn<(locale: Locale) => Promise<DriverListResponse | null>>(),
);
vi.mock('~/lib/fleet/get-drivers', () => ({ getDrivers }));

/** The answer of the api for the FAQ with a question that shows in these languages; the sitemap reads no question. */
function faq(languages: readonly Locale[] = locales): FaqResponse {
  return { locale: 'en', contentLocale: 'en', locales: languages, items: [] };
}

/** The answer of the api for a page with a text in these languages. */
function infoPage(page: InfoPageCode, languages: readonly Locale[] = locales): InfoPageResponse {
  return {
    page,
    locale: 'en',
    contentLocale: 'en',
    locales: languages,
    title: page,
    seoDescription: page,
    body: page,
    contentUpdatedAt: '2026-12-26T17:08:00Z',
    image: null,
  };
}

const NO_PACKAGES: HourlyPackagesResponse = { vndPerUsd: 26_000, packages: [] };
const ONE_PACKAGE: HourlyPackagesResponse = {
  vndPerUsd: 26_000,
  packages: [
    {
      id: 'package-8-hours',
      hours: 8,
      kmLimit: 100,
      prices: [{ vehicleType: 'seat-4', vnd: 1_300_000, extraHourVnd: null, extraKmVnd: null }],
    },
  ],
};

/** A visible day trip in one language, by its current slug there. */
function tour(id: string, slug: string, alternates: LocalizedSlug[]): TourSummary {
  return {
    id,
    slug,
    name: slug,
    startPlace: { id: 'hue', name: 'Hue' },
    durationMinutes: 480,
    prices: [{ vehicleType: 'seat-4', vnd: 700_000 }],
    coverImage: null,
    alternates,
  };
}

function tourListOf(toursByLocale: Record<Locale, TourSummary[]>) {
  const localesWithTours = locales.filter((locale) => toursByLocale[locale].length > 0);
  return (locale: Locale): Promise<TourListResponse> =>
    Promise.resolve({ locale, vndPerUsd: 26_000, localesWithTours, tours: toursByLocale[locale] });
}

const NO_TOURS: Record<Locale, TourSummary[]> = { en: [], vi: [], ko: [], zh: [], ja: [], fr: [] };

/** Hue City Tour – 3 sites, published in en and vi. */
const HUE_CITY_TOUR: LocalizedSlug[] = [
  { locale: 'en', slug: 'hue-city-tour-3-sites' },
  { locale: 'vi', slug: 'hue-city-tour-3-diem' },
];

/** The visible tours of each language: en and vi one each, the others none. */
const TOURS_BY_LOCALE: Record<Locale, TourSummary[]> = {
  ...NO_TOURS,
  en: [tour('t1', 'hue-city-tour-3-sites', HUE_CITY_TOUR)],
  vi: [tour('t1', 'hue-city-tour-3-diem', HUE_CITY_TOUR)],
};

/** A visible route in one language: its id, its current slug there, and the published versions the api lists. */
function route(id: string, slug: string, alternates: LocalizedSlug[]): RouteSummary {
  return {
    id,
    slug,
    name: slug,
    origin: { id: 'from', name: 'From', nameEn: 'From', isAirport: false },
    destination: { id: 'to', name: 'To', nameEn: 'To', isAirport: false },
    distanceKm: 30,
    durationMinutes: 60,
    prices: [{ vehicleType: 'seat-4', vnd: 1_200_000 }],
    coverImage: null,
    alternates,
  };
}

/** Da Nang → Hoi An, published in en, vi and fr, each with its own slug. */
const DA_NANG_TO_HOI_AN: LocalizedSlug[] = [
  { locale: 'en', slug: 'da-nang-to-hoi-an' },
  { locale: 'vi', slug: 'da-nang-di-hoi-an' },
  { locale: 'fr', slug: 'da-nang-a-hoi-an' },
];
/** Hoi An → Hue, published in en only. */
const HOI_AN_TO_HUE: LocalizedSlug[] = [{ locale: 'en', slug: 'hoi-an-to-hue' }];

/** The visible routes of each language: en has two, vi and fr one, ko, zh and ja none. */
const ROUTES_BY_LOCALE: Record<Locale, RouteSummary[]> = {
  en: [
    route('r1', 'da-nang-to-hoi-an', DA_NANG_TO_HOI_AN),
    route('r2', 'hoi-an-to-hue', HOI_AN_TO_HUE),
  ],
  vi: [route('r1', 'da-nang-di-hoi-an', DA_NANG_TO_HOI_AN)],
  ko: [],
  zh: [],
  ja: [],
  fr: [route('r1', 'da-nang-a-hoi-an', DA_NANG_TO_HOI_AN)],
};

function listOf(routesByLocale: Record<Locale, RouteSummary[]>) {
  const localesWithRoutes = locales.filter((locale) => routesByLocale[locale].length > 0);
  return (locale: Locale): Promise<RouteListResponse> =>
    Promise.resolve({
      locale,
      vndPerUsd: 26_000,
      localesWithRoutes,
      routes: routesByLocale[locale],
    });
}

beforeEach(() => {
  getRouteList.mockReset();
  getRouteList.mockImplementation(listOf(ROUTES_BY_LOCALE));
  getTourList.mockReset();
  getTourList.mockImplementation(tourListOf(NO_TOURS));
  getHourlyPackages.mockReset();
  getHourlyPackages.mockResolvedValue(NO_PACKAGES);
  getInfoPage.mockReset();
  getInfoPage.mockImplementation((page) => Promise.resolve(infoPage(page)));
  getFaq.mockReset();
  getFaq.mockResolvedValue(faq());
  getDrivers.mockReset();
  getDrivers.mockImplementation((locale) => Promise.resolve({ locale, drivers: [] }));
});

const ORIGIN = 'https://site.example.test';

/** The information pages, the Contact page and the page of the cars, the last URLs of the sitemap. */
const isInfoPage = (url: string) =>
  [...infoPageCodes, 'faq'].some((page) => url.endsWith(`/${page}`));
const isContact = (url: string) => url.endsWith('/contact');
const isCars = (url: string) => url.endsWith('/cars');

/** The URLs of the sitemap but those pages: the home page, the lists and their pages. */
const urlsOfLists = async () =>
  (await sitemap())
    .map((entry) => entry.url)
    .filter((url) => !isInfoPage(url) && !isContact(url) && !isCars(url));

/** The `<url>` of the sitemap with this `<loc>`. */
async function entryOf(path: string) {
  return (await sitemap()).find((entry) => entry.url === `${ORIGIN}${path}`);
}

/** The six versions of the home page and x-default to /en, keyed by hreflang (SEO section of the SPEC of PCAR-8). */
const HOME_VERSIONS = {
  en: 'https://site.example.test/en',
  vi: 'https://site.example.test/vi',
  ko: 'https://site.example.test/ko',
  'zh-Hans': 'https://site.example.test/zh',
  ja: 'https://site.example.test/ja',
  fr: 'https://site.example.test/fr',
  'x-default': 'https://site.example.test/en',
};

/** The six home pages, the first URLs of the sitemap. */
const HOME_URLS = [
  'https://site.example.test/en',
  'https://site.example.test/vi',
  'https://site.example.test/ko',
  'https://site.example.test/zh',
  'https://site.example.test/ja',
  'https://site.example.test/fr',
];

// The sitemap of the web lists only the pages that answer 200 and are indexed, in their languages (AC33 of PCAR-8; SEO
// section of the SPEC of PCAR-8, "sitemap.xml"): the home page in its six languages, and, since Epic PCAR-52, the route
// list in each language with a visible route and each route page in each language with a published translation (AC29).
describe('sitemap', () => {
  test('AC33 lists the home page once in each of the six languages', async () => {
    const entries = await sitemap();

    expect(entries.map((entry) => entry.url).slice(0, 6)).toEqual(HOME_URLS);
  });

  test('AC33 gives every home page the six versions of its page and x-default to /en', async () => {
    const entries = await sitemap();

    for (const entry of entries.slice(0, 6)) {
      expect(entry.alternates?.languages).toEqual(HOME_VERSIONS);
    }
  });

  test('AC29 lists the route list in the languages with a visible route only, then each route page', async () => {
    expect((await urlsOfLists()).slice(6)).toEqual([
      `${ORIGIN}/en/routes`,
      `${ORIGIN}/vi/routes`,
      `${ORIGIN}/fr/routes`,
      `${ORIGIN}/en/routes/da-nang-to-hoi-an`,
      `${ORIGIN}/en/routes/hoi-an-to-hue`,
      `${ORIGIN}/vi/routes/da-nang-di-hoi-an`,
      `${ORIGIN}/fr/routes/da-nang-a-hoi-an`,
    ]);
  });

  test('AC14 has no route list of a language with no visible route, nor in the xhtml:link of the others', async () => {
    const entries = await sitemap();
    const urls = entries.flatMap((entry) => [
      entry.url,
      ...Object.values(entry.alternates?.languages ?? {}),
    ]);

    for (const prefix of ['ko', 'zh', 'ja']) {
      expect(urls).not.toContain(`${ORIGIN}/${prefix}/routes`);
    }
  });

  test('AC29 gives each route list the versions in the sitemap, and x-default to /en', async () => {
    expect((await entryOf('/vi/routes'))?.alternates?.languages).toEqual({
      en: `${ORIGIN}/en/routes`,
      vi: `${ORIGIN}/vi/routes`,
      fr: `${ORIGIN}/fr/routes`,
      'x-default': `${ORIGIN}/en/routes`,
    });
  });

  test('AC29 gives each route page its published versions, each by the slug of its language', async () => {
    const versions = {
      en: `${ORIGIN}/en/routes/da-nang-to-hoi-an`,
      vi: `${ORIGIN}/vi/routes/da-nang-di-hoi-an`,
      fr: `${ORIGIN}/fr/routes/da-nang-a-hoi-an`,
      'x-default': `${ORIGIN}/en/routes/da-nang-to-hoi-an`,
    };

    expect((await entryOf('/en/routes/da-nang-to-hoi-an'))?.alternates?.languages).toEqual(
      versions,
    );
    expect((await entryOf('/fr/routes/da-nang-a-hoi-an'))?.alternates?.languages).toEqual(versions);
  });

  test('AC29 a route page with an English version only lists itself and x-default', async () => {
    expect((await entryOf('/en/routes/hoi-an-to-hue'))?.alternates?.languages).toEqual({
      en: `${ORIGIN}/en/routes/hoi-an-to-hue`,
      'x-default': `${ORIGIN}/en/routes/hoi-an-to-hue`,
    });
  });

  test('AC29 a route with no English version has no x-default', async () => {
    getRouteList.mockImplementation(
      listOf({
        ...ROUTES_BY_LOCALE,
        en: [],
        fr: [],
        vi: [route('r3', 'hoi-an-di-hue', [{ locale: 'vi', slug: 'hoi-an-di-hue' }])],
      }),
    );

    expect((await entryOf('/vi/routes/hoi-an-di-hue'))?.alternates?.languages).toEqual({
      vi: `${ORIGIN}/vi/routes/hoi-an-di-hue`,
    });
    expect((await entryOf('/vi/routes'))?.alternates?.languages).toEqual({
      vi: `${ORIGIN}/vi/routes`,
    });
  });

  test('AC29 lists in xhtml:link only the versions that are in the sitemap', async () => {
    // The api lists a Korean version of Da Nang → Hoi An, but the Korean list, read at another time, does not have it.
    const withKorean: LocalizedSlug[] = [
      ...DA_NANG_TO_HOI_AN,
      { locale: 'ko', slug: 'da-nang-to-hoi-an' },
    ];
    getRouteList.mockImplementation(
      listOf({ ...ROUTES_BY_LOCALE, en: [route('r1', 'da-nang-to-hoi-an', withKorean)] }),
    );

    const languages = (await entryOf('/en/routes/da-nang-to-hoi-an'))?.alternates?.languages;

    expect(Object.keys(languages ?? {})).toEqual(['en', 'vi', 'fr', 'x-default']);
  });

  test('AC29 with no visible route in any language, the sitemap has the home pages alone', async () => {
    getRouteList.mockImplementation(listOf({ en: [], vi: [], ko: [], zh: [], ja: [], fr: [] }));

    expect(await urlsOfLists()).toEqual(HOME_URLS);
  });

  test('NFR3 fails, so that the sitemap answers 500, while the web has never read the routes of a language', async () => {
    getRouteList.mockImplementation((locale) =>
      locale === 'ja' ? Promise.resolve(null) : listOf(ROUTES_BY_LOCALE)(locale),
    );

    await expect(sitemap()).rejects.toThrow(/ja/);
  });

  test('AC9 lists the list of day trips in the languages with a visible tour only, then each tour page, after the routes', async () => {
    getTourList.mockImplementation(tourListOf(TOURS_BY_LOCALE));

    const urls = await urlsOfLists();

    expect(urls.slice(-4)).toEqual([
      `${ORIGIN}/en/day-trips`,
      `${ORIGIN}/vi/day-trips`,
      `${ORIGIN}/en/day-trips/hue-city-tour-3-sites`,
      `${ORIGIN}/vi/day-trips/hue-city-tour-3-diem`,
    ]);
    expect(urls.filter((url) => url.endsWith('/day-trips'))).toHaveLength(2);
  });

  test('AC9 gives each tour page its published versions, each by the slug of its language, and x-default to /en', async () => {
    getTourList.mockImplementation(tourListOf(TOURS_BY_LOCALE));
    const versions = {
      en: `${ORIGIN}/en/day-trips/hue-city-tour-3-sites`,
      vi: `${ORIGIN}/vi/day-trips/hue-city-tour-3-diem`,
      'x-default': `${ORIGIN}/en/day-trips/hue-city-tour-3-sites`,
    };

    expect((await entryOf('/en/day-trips/hue-city-tour-3-sites'))?.alternates?.languages).toEqual(
      versions,
    );
    expect((await entryOf('/vi/day-trips/hue-city-tour-3-diem'))?.alternates?.languages).toEqual(
      versions,
    );
  });

  test('AC9 lists the tour pages in the order of the languages, then of the admin', async () => {
    const dmz: LocalizedSlug[] = [{ locale: 'en', slug: 'hue-dmz-tour' }];
    getTourList.mockImplementation(
      tourListOf({
        ...TOURS_BY_LOCALE,
        en: [tour('t2', 'hue-dmz-tour', dmz), ...TOURS_BY_LOCALE.en],
      }),
    );

    const pages = (await sitemap())
      .map((entry) => entry.url)
      .filter((url) => url.includes('/day-trips/'));

    expect(pages).toEqual([
      `${ORIGIN}/en/day-trips/hue-dmz-tour`,
      `${ORIGIN}/en/day-trips/hue-city-tour-3-sites`,
      `${ORIGIN}/vi/day-trips/hue-city-tour-3-diem`,
    ]);
  });

  test('AC9 gives each list of day trips the versions in the sitemap, and x-default to /en', async () => {
    getTourList.mockImplementation(tourListOf(TOURS_BY_LOCALE));
    const versions = {
      en: `${ORIGIN}/en/day-trips`,
      vi: `${ORIGIN}/vi/day-trips`,
      'x-default': `${ORIGIN}/en/day-trips`,
    };

    expect((await entryOf('/en/day-trips'))?.alternates?.languages).toEqual(versions);
    expect((await entryOf('/vi/day-trips'))?.alternates?.languages).toEqual(versions);
  });

  test('AC2 has no list of day trips of a language with no visible tour, nor in the xhtml:link of the others', async () => {
    getTourList.mockImplementation(tourListOf(TOURS_BY_LOCALE));

    const urls = (await sitemap()).flatMap((entry) => [
      entry.url,
      ...Object.values(entry.alternates?.languages ?? {}),
    ]);

    for (const prefix of ['ko', 'zh', 'ja', 'fr']) {
      expect(urls).not.toContain(`${ORIGIN}/${prefix}/day-trips`);
    }
  });

  test('AC9 a list of day trips with no English version has no x-default', async () => {
    getTourList.mockImplementation(
      tourListOf({
        ...NO_TOURS,
        vi: [tour('t2', 'hue-dmz-tour', [{ locale: 'vi', slug: 'hue-dmz-tour' }])],
      }),
    );

    expect((await entryOf('/vi/day-trips'))?.alternates?.languages).toEqual({
      vi: `${ORIGIN}/vi/day-trips`,
    });
  });

  test('NFR3 fails, so that the sitemap answers 500, while the web has never read the tours of a language', async () => {
    getTourList.mockImplementation((locale) =>
      locale === 'ko' ? Promise.resolve(null) : tourListOf(TOURS_BY_LOCALE)(locale),
    );

    await expect(sitemap()).rejects.toThrow(/day trips of ko/);
  });

  test('AC9 with a package, lists the hourly car hire in the six languages, each with the six versions and x-default', async () => {
    getHourlyPackages.mockResolvedValue(ONE_PACKAGE);
    const versions = {
      en: `${ORIGIN}/en/hourly-car-hire`,
      vi: `${ORIGIN}/vi/hourly-car-hire`,
      ko: `${ORIGIN}/ko/hourly-car-hire`,
      'zh-Hans': `${ORIGIN}/zh/hourly-car-hire`,
      ja: `${ORIGIN}/ja/hourly-car-hire`,
      fr: `${ORIGIN}/fr/hourly-car-hire`,
      'x-default': `${ORIGIN}/en/hourly-car-hire`,
    };

    const pages = (await sitemap()).filter((entry) => entry.url.endsWith('/hourly-car-hire'));

    expect(pages.map((entry) => entry.url)).toEqual(
      ['en', 'vi', 'ko', 'zh', 'ja', 'fr'].map((locale) => `${ORIGIN}/${locale}/hourly-car-hire`),
    );
    for (const page of pages) expect(page.alternates?.languages).toEqual(versions);
  });

  test('AC11 with no package, has no page of the hourly car hire', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls.filter((url) => url.includes('hourly-car-hire'))).toEqual([]);
  });

  test('NFR3 fails, so that the sitemap answers 500, while the web has never read the hourly packages', async () => {
    getHourlyPackages.mockResolvedValue(null);

    await expect(sitemap()).rejects.toThrow(/hourly packages/);
  });

  test('AC28 lists About us, How booking works, the three policies and the FAQ in the six languages, each with the six versions and x-default to /en', async () => {
    const pages = (await sitemap()).filter((entry) => isInfoPage(entry.url));

    expect(pages.map((entry) => entry.url)).toEqual(
      [
        'about',
        'how-booking-works',
        'cancellation-policy',
        'privacy-policy',
        'terms',
        'faq',
      ].flatMap((page) =>
        ['en', 'vi', 'ko', 'zh', 'ja', 'fr'].map((locale) => `${ORIGIN}/${locale}/${page}`),
      ),
    );
    for (const page of ['terms', 'about', 'faq']) {
      expect((await entryOf(`/ko/${page}`))?.alternates?.languages).toEqual({
        en: `${ORIGIN}/en/${page}`,
        vi: `${ORIGIN}/vi/${page}`,
        ko: `${ORIGIN}/ko/${page}`,
        'zh-Hans': `${ORIGIN}/zh/${page}`,
        ja: `${ORIGIN}/ja/${page}`,
        fr: `${ORIGIN}/fr/${page}`,
        'x-default': `${ORIGIN}/en/${page}`,
      });
    }
  });

  test('AC9 has the FAQ only in the languages with a question that shows, and nowhere with none', async () => {
    getFaq.mockResolvedValue(faq(['en', 'vi']));
    const pages = (await sitemap()).filter((entry) => entry.url.endsWith('/faq'));

    expect(pages.map((entry) => entry.url)).toEqual([`${ORIGIN}/en/faq`, `${ORIGIN}/vi/faq`]);
    expect(Object.keys(pages[0]?.alternates?.languages ?? {})).toEqual(['en', 'vi', 'x-default']);

    getFaq.mockResolvedValue(faq([]));
    expect((await sitemap()).filter((entry) => entry.url.endsWith('/faq'))).toEqual([]);
  });

  test('NFR4 fails, so that the sitemap answers 500, while the web has never read the FAQ', async () => {
    getFaq.mockResolvedValue(null);

    await expect(sitemap()).rejects.toThrow(/FAQ/);
  });

  test('AC28 lists the Contact page in the six languages, each with the six versions and x-default to /en', async () => {
    const entries = (await sitemap()).filter((entry) => isContact(entry.url));

    expect(entries.map((entry) => entry.url)).toEqual(
      ['en', 'vi', 'ko', 'zh', 'ja', 'fr'].map((locale) => `${ORIGIN}/${locale}/contact`),
    );
    for (const entry of entries) {
      expect(entry).toEqual({
        url: entry.url,
        alternates: {
          languages: {
            en: `${ORIGIN}/en/contact`,
            vi: `${ORIGIN}/vi/contact`,
            ko: `${ORIGIN}/ko/contact`,
            'zh-Hans': `${ORIGIN}/zh/contact`,
            ja: `${ORIGIN}/ja/contact`,
            fr: `${ORIGIN}/fr/contact`,
            'x-default': `${ORIGIN}/en/contact`,
          },
        },
      });
    }
  });

  test('AC11 of PCAR-154 lists the page of the cars in the six languages, each with the six versions and x-default', async () => {
    const entries = (await sitemap()).filter((entry) => isCars(entry.url));

    expect(entries.map((entry) => entry.url)).toEqual(
      ['en', 'vi', 'ko', 'zh', 'ja', 'fr'].map((locale) => `${ORIGIN}/${locale}/cars`),
    );
    for (const entry of entries) {
      expect(entry).toEqual({
        url: entry.url,
        alternates: {
          languages: {
            en: `${ORIGIN}/en/cars`,
            vi: `${ORIGIN}/vi/cars`,
            ko: `${ORIGIN}/ko/cars`,
            'zh-Hans': `${ORIGIN}/zh/cars`,
            ja: `${ORIGIN}/ja/cars`,
            fr: `${ORIGIN}/fr/cars`,
            'x-default': `${ORIGIN}/en/cars`,
          },
        },
      });
    }
  });

  test('AC11 of PCAR-154 lists the page of the drivers in the six languages while a driver shows', async () => {
    getDrivers.mockImplementation((locale) => Promise.resolve({ locale, drivers: [DEMO_AN] }));

    const entries = (await sitemap()).filter((entry) => entry.url.endsWith('/drivers'));

    expect(entries.map((entry) => entry.url)).toEqual(
      ['en', 'vi', 'ko', 'zh', 'ja', 'fr'].map((locale) => `${ORIGIN}/${locale}/drivers`),
    );
    for (const entry of entries) {
      expect(entry).toEqual({
        url: entry.url,
        alternates: {
          languages: {
            en: `${ORIGIN}/en/drivers`,
            vi: `${ORIGIN}/vi/drivers`,
            ko: `${ORIGIN}/ko/drivers`,
            'zh-Hans': `${ORIGIN}/zh/drivers`,
            ja: `${ORIGIN}/ja/drivers`,
            fr: `${ORIGIN}/fr/drivers`,
            'x-default': `${ORIGIN}/en/drivers`,
          },
        },
      });
    }
  });

  test('AC8 of PCAR-154 has no page of the drivers while none shows', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls.filter((url) => url.endsWith('/drivers'))).toEqual([]);
  });

  test('NFR5 of PCAR-154 fails, so that the sitemap answers 500, while the web has never read the drivers', async () => {
    getDrivers.mockResolvedValue(null);

    await expect(sitemap()).rejects.toThrow(/drivers/);
  });

  test('AC5 has no version of a policy in a language with no text, nor in the xhtml:link of the others', async () => {
    getInfoPage.mockImplementation((page) =>
      Promise.resolve(infoPage(page, page === 'terms' ? ['en', 'vi'] : locales)),
    );

    const terms = (await sitemap()).filter((entry) => entry.url.endsWith('/terms'));

    expect(terms.map((entry) => entry.url)).toEqual([`${ORIGIN}/en/terms`, `${ORIGIN}/vi/terms`]);
    for (const entry of terms) {
      expect(entry.alternates?.languages).toEqual({
        en: `${ORIGIN}/en/terms`,
        vi: `${ORIGIN}/vi/terms`,
        'x-default': `${ORIGIN}/en/terms`,
      });
    }
    expect(await entryOf('/ja/privacy-policy')).toBeDefined();
  });

  test('NFR4 fails, so that the sitemap answers 500, while the web has never read a policy', async () => {
    getInfoPage.mockImplementation((page) =>
      Promise.resolve(page === 'terms' ? null : infoPage(page)),
    );

    await expect(sitemap()).rejects.toThrow(/terms/);
  });

  test('writes no lastmod, changefreq or priority', async () => {
    for (const entry of await sitemap()) {
      expect(Object.keys(entry).sort()).toEqual(['alternates', 'url']);
    }
  });

  test('has no sample page of the template', async () => {
    const urls = (await sitemap()).flatMap((entry) => [
      entry.url,
      ...Object.values(entry.alternates?.languages ?? {}).filter((url) => url !== undefined),
    ]);

    expect(urls.filter((url) => /\/products\b/.test(url))).toEqual([]);
  });
});
