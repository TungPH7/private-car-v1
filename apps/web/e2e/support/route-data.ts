// The routes a stub api serves to the E2E of Epic PCAR-140 (Testing section of its plan): a route with every block of the
// page, a route with little data, prices of eight digits, and a page with no exchange rate. One set of data answers every
// test, by slug, so a spec file sets the modes of its stub api once and no test waits for a revalidation:
//
//   api.setRouteListMode({ kind: 'answer', bodyOf: routeListOf });
//   api.setRouteMode({ kind: 'answer', bodyOf: routeDetailOf });
//
// The names of the places are those of the language of the page, as the admin gives them; the slugs, and the text of the
// admin, are the same in every language, unless a test answers with ADMIN_TEXTS. No route has an image, as the stub api
// serves none.

/** The rate of the examples of the SPEC: 1,300,000 VND is about 50 dollars. */
export const VND_PER_USD = 26_000;

/** The configuration of a stub api: two chat channels. */
export const STUB_SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100', phone: '15555550102' },
  updatedAt: '2026-12-25T10:00:00Z',
};

export const ROUTE_SLUGS = {
  /** Every block: an airport pickup, three stops, both lists, an intro, the way back and three more routes. 1,300,000 VND. */
  full: 'da-nang-airport-to-hoi-an',
  /** The same blocks, but the pickup and the stops, with the prices of eight digits: 12,500,000 and 13,500,000 VND. */
  eightDigits: 'da-nang-airport-to-hue',
  /** The way back of the full route, to the airport, with the prices only and no other route from its origin. */
  wayBack: 'hoi-an-to-da-nang-airport',
  /** The same route as `wayBack`, as the tests of the prices name it: a route to an airport. */
  toAirport: 'hoi-an-to-da-nang-airport',
  /** The example of AC2: 3 hours, 120 km, 1,200,000 and 1,500,000 VND. */
  hueToHoiAn: 'hue-to-hoi-an',
  /** The same route on a page with no exchange rate; the list does not have it. */
  noRate: 'hue-to-hoi-an-with-no-rate',
  /** One car, no exchange rate, and no intro, list, stop, pickup or way back; the list does not have it. */
  sparse: 'da-nang-to-lang-co',
  /** A list of what the price includes, and none of what it does not; the list of routes does not have it. */
  includedOnly: 'hue-to-lang-co',
  /** The other way round. */
  excludedOnly: 'lang-co-to-hue',
  /** The widest top of a page: two long names, 20 stops, the most the admin takes, and 12,500,000 VND; not in the list. */
  longNames: 'da-nang-international-airport-to-phong-nha',
} as const;

export type StubPrices = readonly {
  readonly vehicleType: 'seat-4' | 'seat-7';
  readonly vnd: number;
}[];

/** The prices of both cars. */
export const bothCars = (seat4: number, seat7: number): StubPrices => [
  { vehicleType: 'seat-4', vnd: seat4 },
  { vehicleType: 'seat-7', vnd: seat7 },
];

interface StubPlace {
  readonly id: string;
  readonly vi: string;
  readonly en: string;
  readonly isAirport?: boolean;
  /** The names in the languages that have one of their own, over `vi` and `en`. */
  readonly names?: Readonly<Record<string, string>>;
}

const AIRPORT: StubPlace = {
  id: 'place-dad',
  vi: 'Sân bay Đà Nẵng',
  en: 'Da Nang Airport',
  isAirport: true,
  names: { fr: 'Aéroport de Da Nang', ja: 'ダナン空港', ko: '다낭 공항', zh: '岘港机场' },
};
const DA_NANG: StubPlace = {
  id: 'place-da-nang',
  vi: 'Đà Nẵng',
  en: 'Da Nang',
  names: { ja: 'ダナン', ko: '다낭', zh: '岘港' },
};
const HUE: StubPlace = {
  id: 'place-hue',
  vi: 'Huế',
  en: 'Hue',
  names: { fr: 'Hué', ja: 'フエ', ko: '후에', zh: '顺化' },
};
const HOI_AN: StubPlace = {
  id: 'place-hoi-an',
  vi: 'Hội An',
  en: 'Hoi An',
  names: { ja: 'ホイアン', ko: '호이안', zh: '会安' },
};
const LANG_CO: StubPlace = {
  id: 'place-lang-co',
  vi: 'Lăng Cô',
  en: 'Lang Co',
  names: { ja: 'ランコー', ko: '랑꼬', zh: '陵姑' },
};
const LONG_AIRPORT: StubPlace = {
  id: 'place-dad-long',
  vi: 'Sân bay quốc tế Đà Nẵng',
  en: 'Da Nang International Airport',
  isAirport: true,
  names: {
    fr: 'Aéroport international de Da Nang',
    ja: 'ダナン国際空港',
    ko: '다낭 국제공항',
    zh: '岘港国际机场',
  },
};
const LONG_PARK: StubPlace = {
  id: 'place-phong-nha',
  vi: 'Vườn quốc gia Phong Nha - Kẻ Bàng',
  en: 'Phong Nha-Ke Bang National Park',
  names: {
    fr: 'Parc national de Phong Nha-Ke Bang',
    ja: 'フォンニャ＝ケバン国立公園',
    ko: '퐁냐께방 국립공원',
    zh: '风牙己榜国家公园',
  },
};

interface StubRoute {
  readonly slug: string;
  readonly from: StubPlace;
  readonly to: StubPlace;
  readonly km: number;
  readonly minutes: number;
  readonly prices: StubPrices;
}

const FULL: StubRoute = {
  slug: ROUTE_SLUGS.full,
  from: AIRPORT,
  to: HOI_AN,
  km: 35,
  minutes: 50,
  prices: bothCars(1_300_000, 1_600_000),
};
const HUE_TO_HOI_AN: StubRoute = {
  slug: ROUTE_SLUGS.hueToHoiAn,
  from: HUE,
  to: HOI_AN,
  km: 120,
  minutes: 180,
  prices: bothCars(1_200_000, 1_500_000),
};
const EIGHT_DIGITS: StubRoute = {
  slug: ROUTE_SLUGS.eightDigits,
  from: AIRPORT,
  to: HUE,
  km: 105,
  minutes: 150,
  prices: bothCars(12_500_000, 13_500_000),
};
const WAY_BACK: StubRoute = { ...FULL, slug: ROUTE_SLUGS.wayBack, from: HOI_AN, to: AIRPORT };

/** The visible routes, in the order of the admin. */
const LISTED: readonly StubRoute[] = [
  FULL,
  EIGHT_DIGITS,
  {
    slug: 'da-nang-airport-to-da-nang',
    from: AIRPORT,
    to: DA_NANG,
    km: 5,
    minutes: 20,
    prices: bothCars(300_000, 400_000),
  },
  {
    slug: 'da-nang-airport-to-lang-co',
    from: AIRPORT,
    to: LANG_CO,
    km: 40,
    minutes: 60,
    prices: bothCars(1_300_000, 12_500_000),
  },
  WAY_BACK,
  HUE_TO_HOI_AN,
];

const NO_RATE: StubRoute = { ...HUE_TO_HOI_AN, slug: ROUTE_SLUGS.noRate };
const SPARSE: StubRoute = {
  slug: ROUTE_SLUGS.sparse,
  from: DA_NANG,
  to: LANG_CO,
  km: 40,
  minutes: 60,
  prices: [{ vehicleType: 'seat-4', vnd: 1_100_000 }],
};
const LONG_NAMES: StubRoute = {
  slug: ROUTE_SLUGS.longNames,
  from: LONG_AIRPORT,
  to: LONG_PARK,
  km: 310,
  minutes: 390,
  prices: bothCars(12_500_000, 13_500_000),
};

const INCLUDED_ONLY: StubRoute = {
  slug: ROUTE_SLUGS.includedOnly,
  from: HUE,
  to: LANG_CO,
  km: 65,
  minutes: 90,
  prices: bothCars(900_000, 1_100_000),
};
const EXCLUDED_ONLY: StubRoute = {
  ...INCLUDED_ONLY,
  slug: ROUTE_SLUGS.excludedOnly,
  from: LANG_CO,
  to: HUE,
};

function placeRef(locale: string, place: StubPlace) {
  return {
    id: place.id,
    name: place.names?.[locale] ?? (locale === 'vi' ? place.vi : place.en),
    nameEn: place.en,
    isAirport: place.isAirport ?? false,
  };
}

function summaryOf(locale: string, { slug, from, to, km, minutes, prices }: StubRoute) {
  return {
    id: `stub-route-${slug}`,
    slug,
    name: `${from.en} to ${to.en} private car`,
    origin: placeRef(locale, from),
    destination: placeRef(locale, to),
    distanceKm: km,
    durationMinutes: minutes,
    prices,
    coverImage: null,
    alternates: [{ locale, slug }],
  };
}

/** The part of a page under its prices. */
interface StubBlocks {
  readonly intro: string | null;
  readonly included: readonly string[];
  readonly excluded: readonly string[];
  readonly stops: readonly {
    readonly id: string;
    readonly name: string;
    readonly description: string | null;
    readonly image: null;
  }[];
  readonly airportPickup: Readonly<
    Record<'whereDriverWaits' | 'howLongWeWait' | 'ifFlightIsLate', string>
  > | null;
}

const NO_BLOCKS: StubBlocks = {
  intro: null,
  included: [],
  excluded: [],
  stops: [],
  airportPickup: null,
};
const LISTS = {
  intro: 'Your driver takes the coast road, straight to your hotel.',
  included: ['Fuel and driver', 'Tolls and parking fees', 'Bottled water'],
  excluded: ['Entrance tickets', 'Meals'],
};
const EVERY_BLOCK: StubBlocks = {
  ...LISTS,
  stops: [
    {
      id: 'marble-mountains',
      name: 'Marble Mountains',
      description: 'Five limestone hills with caves and pagodas.',
      image: null,
    },
    {
      id: 'my-khe',
      name: 'My Khe Beach',
      description: 'A long sandy beach on the way out of the city.',
      image: null,
    },
    { id: 'tra-que', name: 'Tra Que Village', description: null, image: null },
  ],
  airportPickup: {
    whereDriverWaits: 'Your driver waits at the arrivals exit with your name on a sign.',
    howLongWeWait: 'We wait free of charge for up to 60 minutes after you land.',
    ifFlightIsLate: 'We follow your flight number, so we wait at no extra cost.',
  },
};
/** What the admin writes in one language: the introduction, the two lists and the pickup of the airport. */
type AdminText = Pick<StubBlocks, 'intro' | 'included' | 'excluded' | 'airportPickup'>;

/**
 * The text of the full route in each language, for a test that reads the page in all of them: a word of French may be
 * wider than its column once the reader enlarges the text, and so is the email address of the English introduction
 * (NFR11). The text of the pickup is that of the seed of the api.
 */
export const ADMIN_TEXTS: Readonly<Record<string, AdminText>> = {
  en: {
    ...LISTS,
    intro: `${LISTS.intro}\n\nMore stops? Write to reservations@lanterndrivers.example.`,
    airportPickup: EVERY_BLOCK.airportPickup,
  },
  vi: {
    intro: 'Tài xế đi đường ven biển về phía nam, đưa bạn thẳng tới khách sạn ở Hội An.',
    included: ['Xăng và tài xế', 'Phí cầu đường và đỗ xe', 'Nước uống đóng chai'],
    excluded: ['Vé tham quan', 'Bữa ăn'],
    airportPickup: {
      whereDriverWaits: 'Tài xế đợi ở cửa ra của ga đến, cầm bảng có tên bạn.',
      howLongWeWait: 'Chúng tôi chờ miễn phí tối đa 60 phút sau khi máy bay hạ cánh.',
      ifFlightIsLate:
        'Chúng tôi theo dõi số hiệu chuyến bay, nên khi chuyến bay trễ, tài xế vẫn đợi mà không tính thêm phí.',
    },
  },
  fr: {
    intro: 'Votre chauffeur prend la route côtière vers le sud, directement jusqu’à votre hôtel.',
    included: ['Carburant et chauffeur', 'Péages et frais de stationnement', 'Bouteilles d’eau'],
    excluded: ['Billets d’entrée', 'Repas et rafraîchissements'],
    airportPickup: {
      whereDriverWaits:
        'Votre chauffeur vous attend à la sortie des arrivées du terminal, avec une pancarte à votre nom.',
      howLongWeWait:
        "Nous attendons gratuitement jusqu'à 60 minutes après l'atterrissage de votre vol.",
      ifFlightIsLate:
        "Nous suivons votre numéro de vol : si votre vol est en retard, nous l'attendons sans frais supplémentaires.",
    },
  },
  ja: {
    intro: 'ドライバーが海沿いの道を南へ、ホイアンのホテルまで直接お送りします。',
    included: ['燃料費とドライバー', '通行料と駐車料金', 'ミネラルウォーター'],
    excluded: ['入場料', '食事'],
    airportPickup: {
      whereDriverWaits:
        'ドライバーはターミナルの到着出口で、お名前を書いたボードを持ってお待ちします。',
      howLongWeWait: '飛行機の着陸後、最大60分まで無料でお待ちします。',
      ifFlightIsLate: '便名を確認しているので、フライトが遅れても追加料金なしでお待ちします。',
    },
  },
  ko: {
    intro: '기사가 해안 도로를 따라 남쪽으로 호이안 호텔까지 바로 모셔다 드립니다.',
    included: ['연료비와 기사', '통행료와 주차비', '생수'],
    excluded: ['입장료', '식사'],
    airportPickup: {
      whereDriverWaits: '기사가 터미널 도착 출구에서 고객님의 이름이 적힌 팻말을 들고 기다립니다.',
      howLongWeWait: '항공편 착륙 후 최대 60분까지 무료로 기다립니다.',
      ifFlightIsLate: '항공편 번호를 확인하므로 항공편이 지연되어도 추가 요금 없이 기다립니다.',
    },
  },
  zh: {
    intro: '司机沿海岸公路向南，直接送您到会安的酒店。',
    included: ['油费和司机', '过路费和停车费', '瓶装水'],
    excluded: ['景点门票', '餐费'],
    airportPickup: {
      whereDriverWaits: '司机在航站楼到达出口等候，手持写有您姓名的接机牌。',
      howLongWeWait: '航班落地后，我们免费等候最多 60 分钟。',
      ifFlightIsLate: '我们会跟踪您的航班号，航班延误时司机照常等候，不收额外费用。',
    },
  },
};

/** Twenty stops, the most the admin takes. */
const TWENTY_STOPS: StubBlocks['stops'] = Array.from({ length: 20 }, (_, index) => ({
  id: `stop-${index + 1}`,
  name: `Viewpoint ${index + 1}`,
  description: null,
  image: null,
}));

/** The pages of the routes: the blocks of each and its exchange rate. */
const PAGES: readonly {
  readonly route: StubRoute;
  readonly blocks: StubBlocks;
  readonly vndPerUsd: number | null;
}[] = [
  { route: FULL, blocks: EVERY_BLOCK, vndPerUsd: VND_PER_USD },
  { route: EIGHT_DIGITS, blocks: { ...NO_BLOCKS, ...LISTS }, vndPerUsd: VND_PER_USD },
  { route: WAY_BACK, blocks: NO_BLOCKS, vndPerUsd: VND_PER_USD },
  { route: HUE_TO_HOI_AN, blocks: NO_BLOCKS, vndPerUsd: VND_PER_USD },
  { route: NO_RATE, blocks: NO_BLOCKS, vndPerUsd: null },
  { route: SPARSE, blocks: NO_BLOCKS, vndPerUsd: null },
  {
    route: INCLUDED_ONLY,
    blocks: { ...NO_BLOCKS, included: LISTS.included },
    vndPerUsd: VND_PER_USD,
  },
  {
    route: EXCLUDED_ONLY,
    blocks: { ...NO_BLOCKS, excluded: LISTS.excluded },
    vndPerUsd: VND_PER_USD,
  },
  {
    route: LONG_NAMES,
    blocks: { ...NO_BLOCKS, stops: TWENTY_STOPS },
    vndPerUsd: VND_PER_USD,
  },
];

/** The answer of `GET /api/v1/routes?locale=`. */
export function routeListOf(locale: string) {
  return {
    locale,
    vndPerUsd: VND_PER_USD,
    localesWithRoutes: [locale],
    routes: LISTED.map((route) => summaryOf(locale, route)),
  };
}

/** The answer of `GET /api/v1/routes/{slug}?locale=`, or `null`, a 404, for a slug with no page. */
export function routeDetailOf(locale: string, slug: string) {
  const page = PAGES.find(({ route }) => route.slug === slug);
  if (page === undefined) return null;
  const summary = summaryOf(locale, page.route);
  return {
    locale,
    vndPerUsd: page.vndPerUsd,
    route: {
      ...summary,
      seoTitle: summary.name,
      seoDescription: `${summary.name} with a driver, at a fixed price per car.`,
      ...page.blocks,
    },
  };
}
