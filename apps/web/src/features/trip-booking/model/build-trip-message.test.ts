import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { type Locale } from '~/config/i18n';
import {
  buildTripMessage,
  type TripBookingRequest,
  type TripMessageText,
  type TripSubject,
} from '~/features/trip-booking/model/build-trip-message';

import en from '../../../../messages/en.json';
import fr from '../../../../messages/fr.json';
import ja from '../../../../messages/ja.json';
import ko from '../../../../messages/ko.json';
import vi from '../../../../messages/vi.json';
import zh from '../../../../messages/zh.json';

// The two messages written in advance of the WhatsApp forms of Epic PCAR-104 (USR-TRIP02.20, USR-TRIP03.20): the lines
// of the table "Chuỗi của hai tin" of the SPEC in the language of the page, then the English summary line on every page
// but /en (AC6, AC12), and the line of an empty date left empty (AC7). The strings are the real files of messages,
// formatted by next-intl as the page does.

const MESSAGES = { en, vi, ko, zh, ja, fr } as const;

/** The text of the message on a page of a language, as the form gets it. */
const textOf = (locale: Locale): TripMessageText => {
  const line = createTranslator({
    locale,
    messages: MESSAGES[locale],
    namespace: 'TripBooking.message',
  });
  const summary = createTranslator({
    locale: 'en',
    messages: en,
    namespace: 'TripBooking.summary',
  });
  return {
    locale,
    brand: 'Lantern Drivers',
    line: (key, values) => line(key, values),
    summary: locale === 'en' ? undefined : (key, values) => summary(key, values),
  };
};

/** The tour of AC6 in Vietnamese and in English. */
const TOUR_VI: TripSubject = {
  kind: 'tour',
  name: 'Huế City Tour – 3 Điểm',
  nameEn: 'Hue City Tour – 3 Sites',
};
const TOUR_EN: TripSubject = { ...TOUR_VI, name: 'Hue City Tour – 3 Sites' };

/** The package of AC12. */
const PACKAGE: TripSubject = { kind: 'package', hours: 4, km: 50 };

/** The choices of AC6: 15/12/2026, two passengers, the 4-seat car. */
const request = (
  subject: TripSubject,
  change: Partial<TripBookingRequest> = {},
): TripBookingRequest => ({
  subject,
  date: '2026-12-15',
  passengers: 2,
  vehicleType: 'seat-4',
  ...change,
});

const build = (locale: Locale, subject: TripSubject, change: Partial<TripBookingRequest> = {}) =>
  buildTripMessage(request(subject, change), textOf(locale));

const SUMMARY_AC6 =
  'Day trip request: Hue City Tour – 3 Sites, 15 Dec 2026, 2 passengers, 4-seat car.';

describe('buildTripMessage of a tour', () => {
  it('AC6 writes the example of the SPEC on /vi, word for word', () => {
    expect(build('vi', TOUR_VI)).toBe(
      [
        'Xin chào Lantern Drivers, tôi muốn đặt tour trong ngày:',
        '• Tour: Huế City Tour – 3 Điểm',
        '• Ngày: 15/12/2026',
        '• Số khách: 2',
        '• Loại xe: Xe 4 chỗ',
        SUMMARY_AC6,
      ].join('\n'),
    );
  });

  it('AC6 writes the en version of the table on /en, with no summary line', () => {
    expect(build('en', TOUR_EN)).toBe(
      [
        "Hello Lantern Drivers, I'd like to book a day trip:",
        '• Tour: Hue City Tour – 3 Sites',
        '• Date: 15 Dec 2026',
        '• Passengers: 2',
        '• Car: 4-seat car',
      ].join('\n'),
    );
  });

  it.each([
    [
      'ko',
      '후에 시티투어 – 3곳',
      [
        '안녕하세요 Lantern Drivers, 당일 투어를 예약하고 싶습니다:',
        '• 투어: 후에 시티투어 – 3곳',
        '• 날짜: 2026년 12월 15일',
        '• 인원: 2',
        '• 차량: 4인승 차량',
      ],
    ],
    [
      'zh',
      '顺化城市游 – 3个景点',
      [
        '您好 Lantern Drivers，我想预订一日游：',
        '• 一日游：顺化城市游 – 3个景点',
        '• 日期：2026年12月15日',
        '• 乘客人数：2',
        '• 车型：4座车',
      ],
    ],
    [
      'ja',
      'フエ市内観光 – 3か所',
      [
        'こんにちは Lantern Drivers、日帰りツアーを予約したいです：',
        '• ツアー：フエ市内観光 – 3か所',
        '• 日付：2026年12月15日',
        '• 人数：2',
        '• 車種：4人乗りの車',
      ],
    ],
    [
      'fr',
      'Visite de Hué – 3 sites',
      [
        "Bonjour Lantern Drivers, je souhaite réserver une excursion d'une journée :",
        '• Excursion : Visite de Hué – 3 sites',
        '• Date : 15 décembre 2026',
        '• Passagers : 2',
        '• Véhicule : voiture de 4 places',
      ],
    ],
  ] as const)(
    'AC6 writes the lines in the language of /%s, then the English summary',
    (locale, name, lines) => {
      expect(build(locale, { ...TOUR_VI, name }).split('\n')).toEqual([...lines, SUMMARY_AC6]);
    },
  );

  it('AC7 leaves the line of an empty date empty after its colon, and drops the date from the summary', () => {
    expect(build('vi', TOUR_VI, { date: '' }).split('\n')).toEqual([
      'Xin chào Lantern Drivers, tôi muốn đặt tour trong ngày:',
      '• Tour: Huế City Tour – 3 Điểm',
      '• Ngày: ',
      '• Số khách: 2',
      '• Loại xe: Xe 4 chỗ',
      'Day trip request: Hue City Tour – 3 Sites, 2 passengers, 4-seat car.',
    ]);
  });

  it('writes "1 passenger" and the 7-seat car in the summary', () => {
    expect(
      build('ko', TOUR_VI, { passengers: 1, vehicleType: 'seat-7' }).split('\n').slice(3),
    ).toEqual([
      '• 인원: 1',
      '• 차량: 7인승 차량',
      'Day trip request: Hue City Tour – 3 Sites, 15 Dec 2026, 1 passenger, 7-seat car.',
    ]);
  });

  it('names the tour in the language of the page in the summary when it has no published English version', () => {
    expect(
      build('vi', { ...TOUR_VI, nameEn: null })
        .split('\n')
        .at(-1),
    ).toBe('Day trip request: Huế City Tour – 3 Điểm, 15 Dec 2026, 2 passengers, 4-seat car.');
  });

  it('keeps a name with the signs of ICU messages word for word', () => {
    const name = "L'{Hue} <b>#1</b>";

    expect(build('fr', { kind: 'tour', name, nameEn: name })).toContain(`• Excursion : ${name}\n`);
    expect(build('fr', { kind: 'tour', name, nameEn: name })).toContain(
      `Day trip request: ${name}, 15 Dec 2026`,
    );
  });
});

describe('buildTripMessage of an hourly package', () => {
  it('AC12 writes the example of the SPEC on /vi, word for word', () => {
    expect(build('vi', PACKAGE, { vehicleType: 'seat-7' })).toBe(
      [
        'Xin chào Lantern Drivers, tôi muốn thuê xe theo giờ:',
        '• Gói: 4 giờ, tối đa 50 km',
        '• Ngày: 15/12/2026',
        '• Số khách: 2',
        '• Loại xe: Xe 7 chỗ',
        'Hourly car hire request: 4 hours up to 50 km, 15 Dec 2026, 2 passengers, 7-seat car.',
      ].join('\n'),
    );
  });

  it('writes the en version of the table on /en, with "1 hour", and no summary line', () => {
    expect(build('en', { ...PACKAGE, hours: 1 }, { date: '' }).split('\n')).toEqual([
      "Hello Lantern Drivers, I'd like to hire a car by the hour:",
      '• Package: 1 hour, up to 50 km',
      '• Date: ',
      '• Passengers: 2',
      '• Car: 4-seat car',
    ]);
  });

  it.each([
    [
      'ko',
      '안녕하세요 Lantern Drivers, 시간제로 차량을 대절하고 싶습니다:',
      '• 패키지: 4시간, 최대 50 km',
    ],
    ['zh', '您好 Lantern Drivers，我想按小时包车：', '• 套餐：4小时，最多50公里'],
    [
      'ja',
      'こんにちは Lantern Drivers、時間貸しで車をチャーターしたいです：',
      '• プラン：4時間、50 kmまで',
    ],
    [
      'fr',
      "Bonjour Lantern Drivers, je souhaite louer une voiture avec chauffeur à l'heure :",
      "• Forfait : 4 heures, jusqu'à 50 km",
    ],
  ] as const)(
    'writes the package in the language of /%s, then the English summary',
    (locale, greeting, line) => {
      const lines = build(locale, PACKAGE).split('\n');

      expect(lines.slice(0, 2)).toEqual([greeting, line]);
      expect(lines.at(-1)).toBe(
        'Hourly car hire request: 4 hours up to 50 km, 15 Dec 2026, 2 passengers, 4-seat car.',
      );
    },
  );
});
