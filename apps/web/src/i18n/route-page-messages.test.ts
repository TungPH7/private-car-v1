// @vitest-environment node
import { describe, expect, it } from 'vitest';

import en from '../../messages/en.json';
import fr from '../../messages/fr.json';
import ja from '../../messages/ja.json';
import ko from '../../messages/ko.json';
import vi from '../../messages/vi.json';
import zh from '../../messages/zh.json';

// Epic PCAR-140 (Story PCAR-150), AC22. The strings of the route page (USR-ROUT02) are those of the two tables of the
// story "Ngôn ngữ, accessibility và các trang dùng chung" of its SPEC, word for word: the owner approved those tables, so
// another wording is a question to the owner. route-languages.spec.ts reads the same strings on the page.

const MESSAGES = { en, vi, fr, ja, ko, zh };
type Locale = keyof typeof MESSAGES;

const LOCALES = ['en', 'vi', 'fr', 'ja', 'ko', 'zh'] as const satisfies readonly Locale[];

/** U+202F, the narrow no-break space French puts before "?" and ":". */
const NNBSP = '\u202f';

type Messages = (typeof MESSAGES)[Locale];

/** The first table, a row per string, in the order of LOCALES. */
const NEW_STRINGS: readonly [
  name: string,
  read: (messages: Messages) => string,
  row: readonly string[],
][] = [
  [
    'after the "from" price',
    (m) => m.RoutePage.perCar,
    ['per car', 'mỗi xe', 'par voiture', '1台あたり', '차량당', '每车'],
  ],
  [
    'name of the list of sections',
    (m) => m.RouteContents.title,
    [
      'On this page',
      'Trong trang này',
      'Sur cette page',
      'このページの内容',
      '이 페이지의 내용',
      '本页内容',
    ],
  ],
  [
    'list of sections: prices',
    (m) => m.RouteContents.prices,
    ['Prices', 'Giá xe', 'Tarifs', '料金', '요금', '价格'],
  ],
  [
    'list of sections: included',
    (m) => m.RouteContents.included,
    [
      "What's included",
      'Giá đã gồm gì',
      'Ce qui est inclus',
      '料金に含まれるもの',
      '요금 포함 사항',
      '价格包含什么',
    ],
  ],
  [
    'list of sections: airport pickup',
    (m) => m.RouteContents.airport,
    [
      'Airport pickup',
      'Đón sân bay',
      'Accueil à l’aéroport',
      '空港お出迎え',
      '공항 픽업',
      '机场接机',
    ],
  ],
  [
    'list of sections: stops',
    (m) => m.RouteContents.stops,
    [
      'Stops along the way',
      'Điểm dừng dọc đường',
      'Arrêts en chemin',
      '途中の立ち寄り先',
      '가는 길의 정차 지점',
      '沿途停靠点',
    ],
  ],
  [
    'list of sections: more routes',
    (m) => m.RouteContents.more,
    ['More routes', 'Các tuyến khác', 'Autres trajets', 'その他のルート', '다른 노선', '更多路线'],
  ],
  [
    'lead of the stops',
    (m) => m.RouteDetails.stopsLead,
    [
      'In the order you pass them, from {from} to {to}.',
      'Theo thứ tự xe đi qua, từ {from} đến {to}.',
      'Dans l’ordre de votre passage ({from} – {to}).',
      '{from}から{to}まで、通過する順にご案内します。',
      '{from}에서 {to}까지, 지나가는 순서대로입니다.',
      '从{from}到{to}，按途经顺序排列。',
    ],
  ],
  [
    'first row of the stops',
    (m) => m.RouteDetails.stopsStart,
    ['Start', 'Điểm đi', 'Départ', '出発', '출발', '出发'],
  ],
  [
    'last row of the stops',
    (m) => m.RouteDetails.stopsArrive,
    ['Arrive', 'Điểm đến', 'Arrivée', '到着', '도착', '到达'],
  ],
  [
    'label of a stop',
    (m) => m.RouteDetails.stopNumber,
    [
      'Stop {n} of {total}',
      'Điểm dừng {n}/{total}',
      'Arrêt {n} sur {total}',
      '立ち寄り先 {n}/{total}',
      '정차 지점 {n}/{total}',
      '第{n}站，共{total}站',
    ],
  ],
];

describe('the strings of the route page', () => {
  it.each(NEW_STRINGS)('AC22 %s, as the table of the SPEC in the six languages', (_, read, row) => {
    expect(LOCALES.map((locale) => read(MESSAGES[locale]))).toEqual(row);
  });

  it('AC22 the rewritten French strings name each place on its own, with no "de" before it', () => {
    expect(fr.RoutePage.pricesTitle).toBe(`Prix${NNBSP}: {from} – {to}`);
    expect(fr.RoutePage.summary).toBe(
      `Voiture privée, trajet {from} – {to}${NNBSP}: {duration}, {distance} km. Prix fixe à partir de {price} par voiture, en {vehicles, select, both {voiture de 4 ou 7 places} four {voiture de 4 places} other {voiture de 7 places}}.`,
    );
    expect(fr.RoutePage.coverAlt).toBe('Trajet en voiture privée {from} – {to}');
    expect(fr.RouteEnd.moreRoutesTitle).toBe('Autres trajets, départ {from}');
    expect(fr.Routes.airportPickup).toBe('Accueil à l’aéroport');
  });

  it('AC22 French has a narrow no-break space before "?" and ":" on the route page', () => {
    expect(fr.RouteDetails.pickupTitle).toBe(`Prise en charge${NNBSP}: {airport}`);
    expect(fr.RouteEnd.ctaTitle).toBe(`Prêt à réserver${NNBSP}? Écrivez-nous.`);

    const page = JSON.stringify([fr.RoutePage, fr.RouteDetails, fr.RouteEnd, fr.RouteContents]);
    expect(page.match(/[ \u00a0][?:;!]/g)).toBeNull();
  });
});
