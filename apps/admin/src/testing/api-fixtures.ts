// Responses of the Java API (`apps/api`, PCAR-4) for unit tests, in the exact shape it sends.

export const ADMIN_ID = '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead10';

/** `GET /v1/users/me` of an ADMIN: the permissions every profile below starts from. */
export const ADMIN_PROFILE = {
  id: ADMIN_ID,
  email: 'admin@example.com',
  name: 'Admin',
  phoneNumber: null,
  avatar: null,
  role: {
    name: 'ADMIN',
    permissions: [
      {
        name: 'holiday-theme:update',
        module: 'holiday-theme',
        method: 'PUT',
        path: '/api/v1/site-settings/holiday-theme',
      },
      { name: 'image:upload', module: 'image', method: 'POST', path: '/api/v1/admin/images' },
    ],
  },
};

/** `GET /v1/users/me` of a CUSTOMER: no permission. */
export const CUSTOMER_PROFILE = {
  ...ADMIN_PROFILE,
  id: '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead11',
  email: 'customer@example.com',
  name: 'Customer',
  role: { name: 'CUSTOMER', permissions: [] },
};

/** `POST /v1/auth/tokens` on success. */
export function apiTokenPair(accessToken = 'a.b.c', refreshToken = 'refresh-1') {
  return { accessToken, refreshToken, tokenType: 'Bearer', expiresIn: 900 };
}

/** `GET /api/v1/site-settings` (API Contract "Cài đặt site" of the plan of PCAR-8): public, no token. */
export const SITE_SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100', line: 'lanterndrivers.test' },
  updatedAt: '2026-12-05T03:42:00Z',
};

/** `GET /api/v1/holiday-themes` (API Contract "Theme dịp lễ"): the catalog by position, Default in use. */
export const HOLIDAY_THEMES = [
  { code: 'default', group: 'YEAR_ROUND', position: 1, active: true },
  { code: 'christmas', group: 'HOLIDAY', position: 2, active: false },
];

/** `PUT /api/v1/site-settings/holiday-theme` on success, for the code of the body. */
export function holidayThemeSelection(code: string, changedAt = '2026-12-08T03:42:00Z') {
  return { code, changedAt };
}

/** The localized name of a place, as the api sends it: always the six languages of the web. */
function placeName(en: string, vi: string) {
  return { en, vi, ko: en, zh: en, ja: en, fr: en };
}

/**
 * `GET /api/v1/admin/routes` (API Contract "Tuyến của admin" of the plan of PCAR-52): every route by position. Huế →
 * Hội An is visible in three languages, 120 km in 3 hours; Đà Nẵng → Hội An is hidden, published in English only, with
 * no price of the 7-seat car, 30 km in 45 minutes; Huế → Đà Nẵng has no cover and no published language, 100 km in 2
 * hours 30 minutes.
 */
export const ADMIN_ROUTES = {
  routes: [
    {
      id: '01970000-0000-7000-8000-000000000301',
      position: 1,
      origin: placeName('Hue', 'Huế'),
      destination: placeName('Hoi An', 'Hội An'),
      distanceKm: 120,
      durationMinutes: 180,
      prices: [
        { vehicleType: 'seat-4', vnd: 1200000 },
        { vehicleType: 'seat-7', vnd: 1500000 },
      ],
      isVisible: true,
      publishedLocales: ['en', 'vi', 'ko'],
      coverImage: { key: '5eed0000000000000000000000000001', width: 1280, height: 854 },
    },
    {
      id: '01970000-0000-7000-8000-000000000302',
      position: 2,
      origin: placeName('Da Nang', 'Đà Nẵng'),
      destination: placeName('Hoi An', 'Hội An'),
      distanceKm: 30,
      durationMinutes: 45,
      prices: [{ vehicleType: 'seat-4', vnd: 800000 }],
      isVisible: false,
      publishedLocales: ['en'],
      coverImage: { key: '5eed0000000000000000000000000002', width: 1280, height: 854 },
    },
    {
      id: '01970000-0000-7000-8000-000000000303',
      position: 3,
      origin: placeName('Hue', 'Huế'),
      destination: placeName('Da Nang', 'Đà Nẵng'),
      distanceKm: 100,
      durationMinutes: 150,
      prices: [
        { vehicleType: 'seat-4', vnd: 1100000 },
        { vehicleType: 'seat-7', vnd: 1400000 },
      ],
      isVisible: true,
      publishedLocales: [],
      coverImage: null,
    },
  ],
};

/** `GET /v1/users/me` of an ADMIN who manages the routes: route:manage, as V22 of the api grants it. */
export const ROUTE_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  role: {
    name: 'ADMIN',
    permissions: [
      ...ADMIN_PROFILE.role.permissions,
      {
        name: 'route:manage',
        module: 'route',
        method: 'PUT',
        path: '/api/v1/admin/routes/{routeId}',
      },
    ],
  },
};

/** `GET /api/v1/admin/exchange-rate` (API Contract "Tỷ giá" of the plan of PCAR-52): 26,000 dong for 1 US dollar. */
export const EXCHANGE_RATE = {
  vndPerUsd: 26000,
  version: 3,
  updatedAt: '2026-12-16T03:00:00Z',
};

/** `PUT /api/v1/admin/exchange-rate` on success: the rate of the body, its version one higher. */
export function savedExchangeRate(
  vndPerUsd: number | null,
  version: number,
  updatedAt = '2026-12-17T03:42:00Z',
) {
  return { vndPerUsd, version: version + 1, updatedAt };
}

/** `GET /v1/users/me` of an ADMIN who manages the exchange rate: exchange-rate:manage, as V22 of the api grants it. */
export const EXCHANGE_RATE_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  role: {
    name: 'ADMIN',
    permissions: [
      ...ADMIN_PROFILE.role.permissions,
      {
        name: 'exchange-rate:manage',
        module: 'exchange-rate',
        method: 'PUT',
        path: '/api/v1/admin/exchange-rate',
      },
    ],
  },
};

/** `GET /v1/users/me` of an ADMIN who manages the places: place:manage, as V22 of the api grants it. */
export const PLACE_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  role: {
    name: 'ADMIN',
    permissions: [
      ...ADMIN_PROFILE.role.permissions,
      {
        name: 'place:manage',
        module: 'place',
        method: 'PUT',
        path: '/api/v1/admin/places/{placeId}',
      },
    ],
  },
};

export const DA_NANG_AIRPORT_ID = '01970000-0000-7000-8000-000000000104';
export const HAI_VAN_PASS_ID = '01970000-0000-7000-8000-000000000105';

/** `GET /api/v1/admin/places` (API Contract "Địa điểm của admin"): unpaged, in no particular order. */
export const ADMIN_PLACES = {
  places: [
    {
      id: '01970000-0000-7000-8000-000000000102',
      names: { en: 'Hoi An', vi: 'Hội An', ko: '호이안', zh: '会安', ja: 'ホイアン', fr: 'Hoi An' },
      isAirport: false,
      routeCount: 3,
      tourCount: 2,
    },
    {
      id: DA_NANG_AIRPORT_ID,
      names: {
        en: 'Da Nang Airport',
        vi: 'Sân bay Đà Nẵng',
        ko: '다낭공항',
        zh: '岘港机场',
        ja: 'ダナン空港',
        fr: 'Aéroport de Da Nang',
      },
      isAirport: true,
      routeCount: 1,
      tourCount: 0,
    },
    {
      id: HAI_VAN_PASS_ID,
      names: {
        en: 'Hai Van Pass',
        vi: 'Đèo Hải Vân',
        ko: '하이반 고개',
        zh: '海云关',
        ja: 'ハイヴァン峠',
        fr: 'Col de Hai Van',
      },
      isAirport: false,
      routeCount: 0,
      tourCount: 0,
    },
  ],
};

/** The pickup text of Da Nang Airport, the same in each language here. */
export const DA_NANG_PICKUP = {
  whereDriverWaits: 'Your driver waits at the arrivals exit.',
  howLongWeWait: 'We wait free of charge for up to 60 minutes.',
  ifFlightIsLate: 'We follow your flight number.',
};

/** `GET /api/v1/admin/places/{placeId}` of Da Nang Airport: an airport with its pickup in English only, used by a route. */
export const DA_NANG_AIRPORT = {
  id: DA_NANG_AIRPORT_ID,
  isAirport: true,
  image: null,
  translations: {
    en: { name: 'Da Nang Airport', description: null, airportPickup: DA_NANG_PICKUP },
    vi: { name: 'Sân bay Đà Nẵng', description: 'Cửa ngõ miền Trung.', airportPickup: null },
    ko: { name: '다낭공항', description: null, airportPickup: null },
    zh: { name: '岘港机场', description: null, airportPickup: null },
    ja: { name: 'ダナン空港', description: null, airportPickup: null },
    fr: { name: 'Aéroport de Da Nang', description: null, airportPickup: null },
  },
  usedByRoutes: [
    {
      id: '01970000-0000-7000-8000-000000000204',
      origin: {
        en: 'Da Nang Airport',
        vi: 'Sân bay Đà Nẵng',
        ko: '다낭공항',
        zh: '岘港机场',
        ja: 'ダナン空港',
        fr: 'Aéroport de Da Nang',
      },
      destination: {
        en: 'Hoi An',
        vi: 'Hội An',
        ko: '호이안',
        zh: '会安',
        ja: 'ホイアン',
        fr: 'Hoi An',
      },
    },
  ],
  usedByTours: [],
  version: 4,
  updatedAt: '2026-12-16T03:42:00Z',
};

/** `GET /api/v1/admin/places/{placeId}` of Hai Van Pass: a place no route or tour uses, so it can be deleted (AC37). */
export const HAI_VAN_PASS = {
  id: HAI_VAN_PASS_ID,
  isAirport: false,
  image: null,
  translations: {
    en: { name: 'Hai Van Pass', description: null, airportPickup: null },
    vi: { name: 'Đèo Hải Vân', description: null, airportPickup: null },
    ko: { name: '하이반 고개', description: null, airportPickup: null },
    zh: { name: '海云关', description: null, airportPickup: null },
    ja: { name: 'ハイヴァン峠', description: null, airportPickup: null },
    fr: { name: 'Col de Hai Van', description: null, airportPickup: null },
  },
  usedByRoutes: [],
  usedByTours: [],
  version: 2,
  updatedAt: '2026-12-16T03:42:00Z',
};

/** A made-up 32-hex image key, as the api names a stored image. */
const IMAGE_HEX = 'fedcba9876543210fedcba9876543210';

/** `POST /api/v1/admin/images` (API Contract "Ảnh"): the image the api made of an upload, not attached yet. */
export const UPLOADED_IMAGE = {
  id: '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead10',
  key: IMAGE_HEX,
  width: 2048,
  height: 1365,
};

/**
 * The AdminPlace the api answers a POST or PUT with: the body it was sent, saved as `id`, with the image of its
 * `imageId` as the key of UPLOADED_IMAGE.
 */
export function savedPlace(
  id: string,
  body: {
    isAirport: boolean;
    imageId?: string | null;
    translations: Record<string, unknown>;
  },
  version = 0,
  updatedAt = '2026-12-17T03:42:00Z',
) {
  return {
    id,
    isAirport: body.isAirport,
    image: body.imageId ? { ...UPLOADED_IMAGE, id: body.imageId } : null,
    translations: body.translations,
    usedByRoutes: [],
    usedByTours: [],
    version,
    updatedAt,
  };
}

export const AIRPORT_ROUTE_ID = '01970000-0000-7000-8000-000000000204';
export const HOI_AN_ID = '01970000-0000-7000-8000-000000000102';
export const HAI_VAN_ID = '01970000-0000-7000-8000-000000000105';

/** A Draft translation with nothing typed, as the api sends a language the route has no text in. */
const EMPTY_ROUTE_TRANSLATION = {
  status: 'DRAFT',
  slug: null,
  name: null,
  seoTitle: null,
  seoDescription: null,
  intro: null,
  included: [],
  excluded: [],
  publishedAt: null,
};

/**
 * `GET /api/v1/admin/routes/{routeId}` (API Contract "Tuyến của admin") of Da Nang Airport → Hoi An: visible, 30 km in
 * 45 minutes, both prices, Hai Van Pass as its one stop, no cover; Published in English, a Vietnamese Draft with a
 * name, the other languages empty.
 */
export const AIRPORT_ROUTE = {
  id: AIRPORT_ROUTE_ID,
  position: 4,
  originPlaceId: DA_NANG_AIRPORT_ID,
  destinationPlaceId: HOI_AN_ID,
  distanceKm: 30,
  durationMinutes: 45,
  prices: [
    { vehicleType: 'seat-4', vnd: 800000 },
    { vehicleType: 'seat-7', vnd: 1000000 },
  ],
  isVisible: true,
  stopPlaceIds: [HAI_VAN_ID],
  coverImage: null,
  translations: {
    en: {
      status: 'PUBLISHED',
      slug: 'da-nang-airport-to-hoi-an',
      name: 'Da Nang Airport to Hoi An private transfer',
      seoTitle: 'Da Nang Airport to Hoi An Private Transfer',
      seoDescription: 'Da Nang Airport to Hoi An private transfer, with pickup after you land.',
      intro: 'Your driver meets you at arrivals.',
      included: ['Fuel and driver', 'Tolls'],
      excluded: ['Entrance tickets'],
      publishedAt: '2026-12-10T03:00:00Z',
    },
    vi: { ...EMPTY_ROUTE_TRANSLATION, name: 'Sân bay Đà Nẵng đi Hội An' },
    ko: EMPTY_ROUTE_TRANSLATION,
    zh: EMPTY_ROUTE_TRANSLATION,
    ja: EMPTY_ROUTE_TRANSLATION,
    fr: EMPTY_ROUTE_TRANSLATION,
  },
  version: 7,
  updatedAt: '2026-12-16T03:42:00Z',
};

/**
 * The AdminRoute, or the AdminTour, the api answers a POST or PUT with: the body it was sent, saved as `id`, with the cover of its
 * `coverImageId` as the key of UPLOADED_IMAGE and each translation published when it is Published.
 */
export function savedRoute<
  T extends { coverImageId: string | null; translations: Record<string, { status: string }> },
>(id: string, body: T, version = 0, updatedAt = '2026-12-17T03:42:00Z') {
  // `version` of a PUT body is overwritten below, by the version the api gives the saved route.
  const { coverImageId, ...route } = body;
  const translations = Object.fromEntries(
    Object.entries(body.translations).map(([locale, translation]) => [
      locale,
      {
        ...translation,
        publishedAt: translation.status === 'PUBLISHED' ? '2026-12-17T03:42:00Z' : null,
      },
    ]),
  );
  return {
    ...route,
    id,
    position: 10,
    coverImage: coverImageId ? { ...UPLOADED_IMAGE, id: coverImageId } : null,
    translations,
    version,
    updatedAt,
  };
}

/** `GET /v1/users/me` of an ADMIN who manages the tours: tour:manage, as the api grants it. */
export const TOUR_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  role: {
    name: 'ADMIN',
    permissions: [
      ...ADMIN_PROFILE.role.permissions,
      {
        name: 'tour:manage',
        module: 'tour',
        method: 'PUT',
        path: '/api/v1/admin/tours/{tourId}',
      },
    ],
  },
};

const NO_NAMES = { en: null, vi: null, ko: null, zh: null, ja: null, fr: null };

/**
 * `GET /api/v1/admin/tours` (API Contract "Tour của admin" of the plan of PCAR-104): every tour by position. The Hue
 * city tour is visible in three languages, 8 hours; the Ba Na Hills tour is hidden, published in English only and named
 * in no other language, with no price of the 7-seat car, 7 hours; the last tour is a draft with a Korean name only, no
 * cover and no price, 4 hours 30 minutes.
 */
export const ADMIN_TOURS = {
  tours: [
    {
      id: '01970000-0000-7000-8000-000000000501',
      position: 1,
      names: {
        ...NO_NAMES,
        en: 'Hue City Tour – 3 Sites',
        vi: 'Huế City Tour – 3 Điểm',
        ko: '후에 시티투어 – 3곳',
      },
      startPlace: placeName('Hue', 'Huế'),
      durationMinutes: 480,
      prices: [
        { vehicleType: 'seat-4', vnd: 700000 },
        { vehicleType: 'seat-7', vnd: 800000 },
      ],
      isVisible: true,
      publishedLocales: ['en', 'vi', 'ko'],
      coverImage: { key: '5eed0000000000000000000000000010', width: 1280, height: 854 },
    },
    {
      id: '01970000-0000-7000-8000-000000000507',
      position: 2,
      names: { ...NO_NAMES, en: 'Ba Na Hills Tour from Da Nang' },
      startPlace: placeName('Da Nang', 'Đà Nẵng'),
      durationMinutes: 420,
      prices: [{ vehicleType: 'seat-4', vnd: 1000000 }],
      isVisible: false,
      publishedLocales: ['en'],
      coverImage: { key: '5eed0000000000000000000000000014', width: 1280, height: 854 },
    },
    {
      id: '01970000-0000-7000-8000-000000000509',
      position: 3,
      names: { ...NO_NAMES, ko: '호이안 투어' },
      startPlace: placeName('Hoi An', 'Hội An'),
      durationMinutes: 270,
      prices: [],
      isVisible: false,
      publishedLocales: [],
      coverImage: null,
    },
  ],
};

export const CITY_TOUR_ID = '01970000-0000-7000-8000-000000000501';

/**
 * `GET /api/v1/admin/tours/{tourId}` (API Contract "Tour của admin") of the Hue city tour: visible, 8 hours, both
 * prices, no cover; a free text line at 08:00, Hai Van Pass at 08:30, then a free text line with no time; Published in
 * English, a Vietnamese Draft with a name and the text of the first line only, the other languages empty. It starts from
 * Hoi An, a place of ADMIN_PLACES, as Hue is not there.
 */
export const CITY_TOUR = {
  id: CITY_TOUR_ID,
  position: 1,
  startPlaceId: HOI_AN_ID,
  durationMinutes: 480,
  prices: [
    { vehicleType: 'seat-4', vnd: 700000 },
    { vehicleType: 'seat-7', vnd: 800000 },
  ],
  isVisible: true,
  coverImage: null,
  itinerary: [
    {
      kind: 'TEXT',
      time: '08:00',
      texts: { en: 'Pick-up at your hotel', vi: 'Đón tại khách sạn' },
    },
    { kind: 'PLACE', time: '08:30', placeId: HAI_VAN_ID },
    { kind: 'TEXT', time: null, texts: { en: 'Lunch' } },
  ],
  translations: {
    en: {
      status: 'PUBLISHED',
      slug: 'hue-city-tour-3-sites',
      name: 'Hue City Tour – 3 Sites',
      seoTitle: 'Hue City Tour by Private Car',
      seoDescription: 'Hue City Tour by private car: three sites in one day.',
      intro: 'Three sites in one day.',
      included: ['Private car and driver', 'Fuel and tolls'],
      excluded: ['Entrance tickets'],
      publishedAt: '2026-12-10T03:00:00Z',
    },
    vi: { ...EMPTY_ROUTE_TRANSLATION, name: 'Huế City Tour – 3 Điểm' },
    ko: EMPTY_ROUTE_TRANSLATION,
    zh: EMPTY_ROUTE_TRANSLATION,
    ja: EMPTY_ROUTE_TRANSLATION,
    fr: EMPTY_ROUTE_TRANSLATION,
  },
  version: 7,
  updatedAt: '2026-12-16T03:42:00Z',
};

/** `GET /v1/users/me` of an ADMIN who manages the hourly packages: hourly-hire:manage, as the api grants it. */
export const HOURLY_HIRE_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  role: {
    name: 'ADMIN',
    permissions: [
      ...ADMIN_PROFILE.role.permissions,
      {
        name: 'hourly-hire:manage',
        module: 'hourly-hire',
        method: 'PUT',
        path: '/api/v1/admin/hourly-packages',
      },
    ],
  },
};

/**
 * `GET /api/v1/admin/hourly-packages` (API Contract "Gói thuê theo giờ của admin" of the plan of PCAR-104), as the seed
 * of Development: 4 hours and 50 km with every price, then 8 hours and 100 km with a 4-seat price only.
 */
export const HOURLY_PACKAGES = {
  packages: [
    {
      id: '01970000-0000-7000-8000-000000000801',
      hours: 4,
      kmLimit: 50,
      prices: [
        { vehicleType: 'seat-4', vnd: 800000, extraHourVnd: 150000, extraKmVnd: 8000 },
        { vehicleType: 'seat-7', vnd: 1000000, extraHourVnd: 200000, extraKmVnd: 10000 },
      ],
    },
    {
      id: '01970000-0000-7000-8000-000000000802',
      hours: 8,
      kmLimit: 100,
      prices: [{ vehicleType: 'seat-4', vnd: 1300000, extraHourVnd: null, extraKmVnd: null }],
    },
  ],
  version: 3,
  updatedAt: '2026-12-20T03:42:00Z',
};

/** `PUT /api/v1/admin/hourly-packages` on success: the packages sent, each with a new id, and the next version. */
export function savedHourlyPackages(
  { packages, version }: { packages: readonly object[]; version: number },
  updatedAt = '2026-12-24T03:42:00Z',
) {
  return {
    packages: packages.map((one, index) => ({
      ...one,
      id: `01970000-0000-7000-8000-0000000009${String(index).padStart(2, '0')}`,
    })),
    version: version + 1,
    updatedAt,
  };
}

/** `GET /v1/users/me` of an ADMIN who manages the information pages: info-page:manage, as V25 of the api grants it. */
export const INFO_PAGE_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  role: {
    name: 'ADMIN',
    permissions: [
      ...ADMIN_PROFILE.role.permissions,
      {
        name: 'info-page:manage',
        module: 'info-page',
        method: 'PUT',
        path: '/api/v1/admin/info-pages/{page}',
      },
    ],
  },
};

const ALL_LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'];

/**
 * `GET /api/v1/admin/info-pages` (API Contract "Trang thông tin của admin" of the plan of PCAR-152): the five pages,
 * the Cancellation policy with no text in Chinese and Japanese, and 9 questions of the FAQ.
 */
export const ADMIN_INFO_PAGES = {
  pages: [
    { page: 'about', locales: ALL_LOCALES, contentUpdatedAt: '2026-12-24T03:42:00Z' },
    { page: 'how-booking-works', locales: ALL_LOCALES, contentUpdatedAt: '2026-12-24T03:40:00Z' },
    {
      page: 'cancellation-policy',
      locales: ['en', 'vi', 'ko', 'fr'],
      contentUpdatedAt: '2026-12-26T02:15:00Z',
    },
    { page: 'privacy-policy', locales: ALL_LOCALES, contentUpdatedAt: '2026-12-24T03:31:00Z' },
    { page: 'terms', locales: ALL_LOCALES, contentUpdatedAt: '2026-12-24T03:31:00Z' },
  ],
  faqItemCount: 9,
};

/** `GET /api/v1/admin/info-pages/cancellation-policy`: a page with no image, and no text in Chinese and Japanese. */
export const CANCELLATION_PAGE = {
  page: 'cancellation-policy',
  image: null,
  translations: {
    en: {
      title: 'Cancellation policy',
      seoDescription: 'Free cancellation up to 24 hours before pickup.',
      body: '## Free cancellation\nCancel up to **24 hours** before your pickup.\n\n- Tell us early.\n- [Contact us](/contact).',
    },
    vi: {
      title: 'Chính sách hủy',
      seoDescription: 'Hủy miễn phí tới 24 giờ trước giờ đón.',
      body: '## Hủy miễn phí\nHủy tới 24 giờ trước giờ đón.',
    },
    ko: {
      title: '취소 정책',
      seoDescription: '24시간 전까지 무료 취소.',
      body: '## 무료 취소\n24시간 전.',
    },
    zh: null,
    ja: null,
    fr: {
      title: 'Politique d’annulation',
      seoDescription: 'Annulation gratuite jusqu’à 24 heures avant.',
      body: '## Annulation gratuite\nJusqu’à 24 heures avant.',
    },
  },
  contentUpdatedAt: '2026-12-26T02:15:00Z',
  version: 3,
};

/** `GET /api/v1/admin/info-pages/about`: the one page with an image. */
export const ABOUT_PAGE = {
  page: 'about',
  image: {
    id: '0193d5b2-7c00-7000-8000-0000000000aa',
    key: '5eed0000000000000000000000000009',
    width: 1280,
    height: 854,
  },
  translations: {
    en: { title: 'About {brand}', seoDescription: 'Who drives you.', body: 'We are {brand}.' },
    vi: null,
    ko: null,
    zh: null,
    ja: null,
    fr: null,
  },
  contentUpdatedAt: '2026-12-24T03:42:00Z',
  version: 0,
};

/** `PUT /api/v1/admin/info-pages/{page}` on success: the texts and the image sent, and the next version. */
export function savedInfoPage(
  page: string,
  body: { imageId: string | null; translations: object; version: number },
  contentUpdatedAt = '2026-12-27T03:42:00Z',
) {
  return {
    page,
    image: body.imageId === null ? null : { ...ABOUT_PAGE.image, id: body.imageId },
    translations: body.translations,
    contentUpdatedAt,
    version: body.version + 1,
  };
}

/**
 * `GET /api/v1/admin/faq-items` (API Contract "FAQ của admin" of the plan of PCAR-152): six questions, by group. The
 * first has a text in English, Vietnamese and French; the third has only English; the fifth is off the web; no question
 * is in the group "changes".
 */
export const FAQ_ITEMS = {
  items: [
    faqItem(1, 'booking', {
      en: ['How do I book a car?', 'Send us [a message](/contact).'],
      vi: ['Làm sao để đặt xe?', 'Nhắn cho chúng tôi.'],
      fr: ['Comment réserver ?', 'Écrivez-nous.'],
    }),
    faqItem(2, 'booking', {
      en: ['How far ahead should I book?', 'One day is enough.'],
      vi: ['Nên đặt trước bao lâu?', 'Một ngày là đủ.'],
    }),
    faqItem(3, 'booking', { en: ['Can I book for today?', 'Yes, ask us first.'] }),
    faqItem(4, 'prices', {
      en: ['Is the price per person?', 'No, per car.'],
      vi: ['Giá tính theo người hay theo xe?', 'Theo xe.'],
    }),
    {
      ...faqItem(5, 'prices', {
        en: ['How do I pay?', 'In cash.'],
        vi: ['Trả tiền thế nào?', 'Tiền mặt.'],
      }),
      isVisible: false,
    },
    faqItem(6, 'airport', {
      en: ['Where will my driver meet me?', 'At arrivals.'],
      vi: ['Tài xế đón ở đâu?', 'Ở sảnh đến.'],
    }),
  ],
};

/** A question of the FAQ, on the web, at version 1; null in every language `texts` leaves out. */
export function faqItem(
  number: number,
  group: string,
  texts: Partial<Record<string, [question: string, answer: string]>>,
) {
  const translations = Object.fromEntries(
    ALL_LOCALES.map((locale) => {
      const text = texts[locale];
      return [locale, text ? { question: text[0], answer: text[1] } : null];
    }),
  );
  const id = `01970000-0000-7000-8000-${String(1000 + number).padStart(12, '0')}`;
  return { id, group, isVisible: true, translations, version: 1 };
}

/** `POST` and `PUT /api/v1/admin/faq-items` on success: the question sent, with the next version. */
export function savedFaqItem(id: string, { version = 0, ...input }: { version?: number }) {
  return { id, ...input, version: version + 1 };
}

/** `GET /v1/users/me` of an ADMIN who manages the cars and the drivers: fleet:manage, as V28 of the api grants it. */
export const FLEET_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  role: {
    name: 'ADMIN',
    permissions: [
      ...ADMIN_PROFILE.role.permissions,
      {
        name: 'fleet:manage',
        module: 'fleet',
        method: 'PUT',
        path: '/api/v1/admin/drivers/{driverId}',
      },
    ],
  },
};

/** A car the owner has saved (API Contract "Loại xe của admin" of the plan of PCAR-154), with a model in 3 languages. */
export const SEAT_4 = {
  code: 'seat-4',
  seats: 4,
  passengers: 3,
  image: {
    id: '01970000-0000-7000-8000-000000001201',
    key: '5eed0000000000000000000000000021',
    width: 1280,
    height: 720,
  },
  models: {
    en: 'Toyota Vios or similar',
    vi: 'Toyota Vios hoặc tương đương',
    ko: null,
    zh: null,
    ja: null,
    fr: 'Toyota Vios ou similaire',
  },
  largeSuitcases: 2,
  smallBags: 1,
  amenities: ['air-conditioning', 'wifi'],
  version: 3,
  savedAt: '2026-12-26T02:15:00Z',
};

/** A car nobody has saved yet, as both are on Production at first (AC3). */
export const SEAT_7 = {
  code: 'seat-7',
  seats: 7,
  passengers: 6,
  image: null,
  models: { en: null, vi: null, ko: null, zh: null, ja: null, fr: null },
  largeSuitcases: null,
  smallBags: null,
  amenities: [],
  version: 0,
  savedAt: null,
};

/** `GET /api/v1/admin/vehicle-types`. */
export const ADMIN_VEHICLE_TYPES = { vehicleTypes: [SEAT_4, SEAT_7] };

/** `PUT /api/v1/admin/vehicle-types/{code}` on success: what was sent, and the next version. */
export function savedVehicleType(
  code: string,
  { imageId, version, ...content }: { imageId: string | null; version: number },
  savedAt = '2026-12-30T03:42:00Z',
) {
  const { seats, passengers } = code === SEAT_7.code ? SEAT_7 : SEAT_4;
  return {
    code,
    seats,
    passengers,
    image: imageId === null ? null : { ...SEAT_4.image, id: imageId },
    ...content,
    version: version + 1,
    savedAt,
  };
}

/** `GET /v1/users/me` of an ADMIN who manages the brand: site-settings:manage, as V25 of the api grants it. */
export const BRAND_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  role: {
    name: 'ADMIN',
    permissions: [
      ...ADMIN_PROFILE.role.permissions,
      {
        name: 'site-settings:manage',
        module: 'site-settings',
        method: 'PUT',
        path: '/api/v1/admin/brand',
      },
    ],
  },
};

/** `GET /api/v1/admin/brand` (API Contract "Thương hiệu của admin" of the plan of PCAR-152). */
export const BRAND = {
  brandName: 'Lantern Drivers',
  email: 'hello@lanterndrivers.test',
  version: 4,
  savedAt: '2026-12-24T03:42:00Z',
};

/** `PUT /api/v1/admin/brand` on success: the name and the email sent, and the next version. */
export function savedBrand(
  body: { brandName: string; email: string | null; version: number },
  savedAt = '2026-12-27T03:42:00Z',
) {
  return { brandName: body.brandName, email: body.email, version: body.version + 1, savedAt };
}

/**
 * `GET /api/v1/admin/contact-settings` (API Contract "Kênh liên hệ của admin" of the plan of PCAR-152): every channel on
 * but the phone, which keeps its number, and a QR code taller than wide.
 */
export const CONTACT_SETTINGS = {
  channels: {
    whatsapp: { value: '15555550100', isEnabled: true },
    zalo: { value: '15555550101', isEnabled: true },
    messenger: { value: 'lanterndrivers.test', isEnabled: true },
    kakaotalk: { value: '_lantern', isEnabled: true },
    line: { value: 'lanterndrivers.test', isEnabled: true },
    wechat: { value: 'lantern-wechat', isEnabled: true },
    phone: { value: '15555550102', isEnabled: false },
  },
  wechatQr: {
    id: '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead77',
    key: 'c'.repeat(32),
    width: 828,
    height: 1124,
  },
  openingMessages: {
    en: "Hello {brand}, I'd like to book a private car.",
    vi: 'Xin chào {brand}, tôi muốn đặt xe riêng.',
    ko: '안녕하세요 {brand}, 전용 차량을 예약하고 싶습니다.',
    zh: '您好 {brand}，我想预订包车。',
    ja: 'こんにちは {brand}、専用車を予約したいです。',
    fr: 'Bonjour {brand}, je souhaite réserver une voiture privée.',
  },
  address: 'Hoàng thành Huế, Huế, Việt Nam',
  mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d3826.3!2d107.5779!3d16.4698',
  replyHours: { from: '06:00', to: '22:00' },
  version: 3,
  savedAt: '2026-12-24T03:42:00Z',
};

/** The AdminContactSettings the api answers a PUT with: the body it was sent, saved, its texts trimmed. */
export function savedContactSettings(
  {
    wechatQrImageId,
    ...body
  }: Omit<typeof CONTACT_SETTINGS, 'wechatQr' | 'savedAt'> & {
    wechatQrImageId: string | null;
  },
  savedAt = '2026-12-27T03:42:00Z',
) {
  const image =
    wechatQrImageId === CONTACT_SETTINGS.wechatQr.id ? CONTACT_SETTINGS.wechatQr : UPLOADED_IMAGE;
  return {
    ...body,
    wechatQr: wechatQrImageId === null ? null : { ...image, id: wechatQrImageId },
    version: body.version + 1,
    savedAt,
  };
}

const NO_DRIVER_TEXT = { highlight: null, introduction: null };

/** A made-up driver on the web (API Contract "Tài xế của admin" of the plan of PCAR-154), with texts in 6 languages. */
export const DEMO_AN = {
  id: '01970000-0000-7000-8000-000000001301',
  firstName: 'Demo An',
  photo: {
    id: '01970000-0000-7000-8000-000000001401',
    key: 'a'.repeat(32),
    width: 840,
    height: 1050,
  },
  drivingSince: 2012,
  homePlace: 'hue',
  languages: ['en', 'vi'],
  consentedOn: '2026-12-01',
  isVisible: true,
  translations: {
    en: { highlight: 'Ask me where to stop.', introduction: 'I live in Hue.\nA sample profile.' },
    vi: { highlight: 'Hỏi tôi chỗ dừng.', introduction: 'Tôi sống ở Huế.' },
    ko: { highlight: '어디서 멈출지 물어보세요.', introduction: '후에에 삽니다.' },
    zh: { highlight: '问我在哪里停车。', introduction: '我住在顺化。' },
    ja: { highlight: '眺めの良い場所をご案内します。', introduction: 'フエに住んでいます。' },
    fr: { highlight: 'Demandez-moi où m’arrêter.', introduction: 'J’habite à Hué.' },
  },
  missingToShow: [],
  version: 3,
  savedAt: '2026-12-26T02:15:00Z',
};

/** A made-up driver on the web with a highlight in Korean and no introduction there. */
export const DEMO_CHI = {
  ...DEMO_AN,
  id: '01970000-0000-7000-8000-000000001303',
  firstName: 'Demo Chi',
  photo: { ...DEMO_AN.photo, id: '01970000-0000-7000-8000-000000001403', key: 'c'.repeat(32) },
  drivingSince: 2019,
  homePlace: 'hoi-an',
  languages: ['en', 'fr'],
  translations: {
    ...DEMO_AN.translations,
    ko: { highlight: '골목길을 잘 압니다.', introduction: null },
  },
};

/** A made-up driver with a name alone, hidden: every condition is missing (AC14). */
export const DEMO_DUNG = {
  id: '01970000-0000-7000-8000-000000001304',
  firstName: 'Demo Dung',
  photo: null,
  drivingSince: null,
  homePlace: null,
  languages: [],
  consentedOn: null,
  isVisible: false,
  translations: {
    en: NO_DRIVER_TEXT,
    vi: NO_DRIVER_TEXT,
    ko: NO_DRIVER_TEXT,
    zh: NO_DRIVER_TEXT,
    ja: NO_DRIVER_TEXT,
    fr: NO_DRIVER_TEXT,
  },
  missingToShow: [
    'consent',
    'photo',
    'drivingSince',
    'homePlace',
    'languages',
    'highlight',
    'introduction',
  ],
  version: 1,
  savedAt: '2026-12-27T02:15:00Z',
};

/** `GET /api/v1/admin/drivers`: in the order of the web, hidden ones included. */
export const ADMIN_DRIVERS = { drivers: [DEMO_AN, DEMO_CHI, DEMO_DUNG] };

/** The id the api gives a new driver. */
export const NEW_DRIVER_ID = '01970000-0000-7000-8000-000000001399';

/** The day the api writes for a consent it did not have. */
export const CONSENT_DAY = '2026-12-30';

/**
 * `POST` or `PUT /api/v1/admin/drivers` on success: what was sent, with the date of the consent the api writes, which
 * stays when there was one, and the next version. The conditions still missing are the api's to say: none here.
 */
export function savedDriver(
  id: string,
  {
    photoId,
    hasConsent,
    ...content
  }: { photoId: string | null; hasConsent: boolean; version?: number },
  savedAt = '2026-12-30T03:42:00Z',
) {
  const known = ADMIN_DRIVERS.drivers.find((driver) => driver.id === id);
  return {
    ...content,
    id,
    photo: photoId === null ? null : { ...DEMO_AN.photo, id: photoId },
    consentedOn: hasConsent ? (known?.consentedOn ?? CONSENT_DAY) : null,
    missingToShow: [],
    version: (content.version ?? 0) + 1,
    savedAt,
  };
}
