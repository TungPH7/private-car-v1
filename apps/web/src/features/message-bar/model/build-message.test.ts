import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { type Locale } from '~/config/i18n';
import {
  buildWhatsAppMessage,
  formatPickupTime,
  type WhatsAppMessageText,
  whatsAppMessageUrl,
  type WhatsAppTrip,
} from '~/features/message-bar/model/build-message';
import { type MessagePlace } from '~/features/message-bar/model/match-airport';

import en from '../../../../messages/en.json';
import fr from '../../../../messages/fr.json';
import ja from '../../../../messages/ja.json';
import ko from '../../../../messages/ko.json';
import vi from '../../../../messages/vi.json';
import zh from '../../../../messages/zh.json';

// The message written in advance of the message bar (Epic PCAR-52, Story PCAR-77; USR-HOME01.29): the lines of the
// table of the SPEC in the language of the page, then the English summary line on every page but /en (AC2, AC3), the
// flight number when From is an airport (AC5), and the line of an empty field left empty (AC6). The strings are the real
// files of messages, formatted by next-intl as the page does.

const MESSAGES = { en, vi, ko, zh, ja, fr } as const;
const BRAND = 'Lantern Drivers';

/** The text of the message on a page of a language, as the bar gets it: its own lines, and the English summary. */
const textOf = (locale: Locale): WhatsAppMessageText => {
  const line = createTranslator({
    locale,
    messages: MESSAGES[locale],
    namespace: 'MessageBar.message',
  });
  const summary = createTranslator({ locale: 'en', messages: en, namespace: 'MessageBar.summary' });
  return {
    locale,
    brand: BRAND,
    line: (key, values) => line(key, values),
    summary: locale === 'en' ? undefined : (key, values) => summary(key, values),
  };
};

/** The places of the seed of Development in one language, with their English names. */
const places = (names: { hue: string; hoiAn: string; daNangAirport: string }): MessagePlace[] => [
  { name: names.hue, nameEn: 'Hue', isAirport: false },
  { name: names.hoiAn, nameEn: 'Hoi An', isAirport: false },
  { name: names.daNangAirport, nameEn: 'Da Nang Airport', isAirport: true },
];

const PLACES: Record<Locale, MessagePlace[]> = {
  en: places({ hue: 'Hue', hoiAn: 'Hoi An', daNangAirport: 'Da Nang Airport' }),
  vi: places({ hue: 'Huế', hoiAn: 'Hội An', daNangAirport: 'Sân bay Đà Nẵng' }),
  ko: places({ hue: '후에', hoiAn: '호이안', daNangAirport: '다낭공항' }),
  zh: places({ hue: '顺化', hoiAn: '会安', daNangAirport: '岘港机场' }),
  ja: places({ hue: 'フエ', hoiAn: 'ホイアン', daNangAirport: 'ダナン空港' }),
  fr: places({ hue: 'Hué', hoiAn: 'Hoi An', daNangAirport: 'Aéroport de Da Nang' }),
};

/** The trip of AC2: Hue to Hoi An on 15/12/2026 at 08:00, two passengers, in the names of the language. */
const tripIn = (locale: Locale, change: Partial<WhatsAppTrip> = {}): WhatsAppTrip => ({
  from: PLACES[locale][0]?.name ?? '',
  to: PLACES[locale][1]?.name ?? '',
  pickupTime: '2026-12-15T08:00',
  passengers: 2,
  ...change,
});

const build = (locale: Locale, change: Partial<WhatsAppTrip> = {}) =>
  buildWhatsAppMessage(tripIn(locale, change), PLACES[locale], textOf(locale));

const SUMMARY_AC2 = 'Private car request: Hue → Hoi An, 15 Dec 2026 08:00, 2 passengers.';

describe('buildWhatsAppMessage', () => {
  it('AC2 writes the example of the SPEC on /vi, word for word', () => {
    expect(build('vi')).toBe(
      [
        'Xin chào Lantern Drivers, tôi muốn đặt xe riêng:',
        '• Từ: Huế',
        '• Đến: Hội An',
        '• Thời gian đón: 15/12/2026 08:00',
        '• Số khách: 2',
        SUMMARY_AC2,
      ].join('\n'),
    );
  });

  it('AC3 writes the en version of the table on /en, with no summary line', () => {
    expect(build('en')).toBe(
      [
        "Hello Lantern Drivers, I'd like to book a private car:",
        '• From: Hue',
        '• To: Hoi An',
        '• Pickup time: 15 Dec 2026 08:00',
        '• Passengers: 2',
      ].join('\n'),
    );
  });

  it('AC3 writes the lines in Korean on /ko, then the English summary', () => {
    expect(build('ko')).toBe(
      [
        '안녕하세요 Lantern Drivers, 전용 차량을 예약하고 싶습니다:',
        '• 출발: 후에',
        '• 도착: 호이안',
        '• 픽업 시간: 2026년 12월 15일 08:00',
        '• 인원: 2',
        SUMMARY_AC2,
      ].join('\n'),
    );
  });

  it('AC3 writes the lines in Chinese on /zh, then the English summary', () => {
    expect(build('zh')).toBe(
      [
        '您好 Lantern Drivers，我想预订包车：',
        '• 出发地：顺化',
        '• 目的地：会安',
        '• 接送时间：2026年12月15日 08:00',
        '• 乘客人数：2',
        SUMMARY_AC2,
      ].join('\n'),
    );
  });

  it('AC3 writes the lines in Japanese on /ja, then the English summary', () => {
    expect(build('ja')).toBe(
      [
        'こんにちは Lantern Drivers、専用車を予約したいです：',
        '• 出発地：フエ',
        '• 目的地：ホイアン',
        '• お迎え日時：2026年12月15日 08:00',
        '• 人数：2',
        SUMMARY_AC2,
      ].join('\n'),
    );
  });

  it('AC3 writes the lines in French on /fr, then the English summary', () => {
    expect(build('fr')).toBe(
      [
        'Bonjour Lantern Drivers, je souhaite réserver une voiture privée :',
        '• Départ : Hué',
        '• Arrivée : Hoi An',
        '• Prise en charge : 15 décembre 2026 à 08:00',
        '• Passagers : 2',
        SUMMARY_AC2,
      ].join('\n'),
    );
  });

  it('AC5 adds the empty flight number right after the pickup time when From is an airport', () => {
    expect(build('vi', { from: 'Sân bay Đà Nẵng' }).split('\n')).toEqual([
      'Xin chào Lantern Drivers, tôi muốn đặt xe riêng:',
      '• Từ: Sân bay Đà Nẵng',
      '• Đến: Hội An',
      '• Thời gian đón: 15/12/2026 08:00',
      '• Số hiệu chuyến bay: ',
      '• Số khách: 2',
      'Private car request: Da Nang Airport → Hoi An, 15 Dec 2026 08:00, 2 passengers.',
    ]);
  });

  it('AC5 knows the airport typed in English, in lowercase, on /en', () => {
    expect(build('en', { from: 'da nang airport' }).split('\n')).toEqual([
      "Hello Lantern Drivers, I'd like to book a private car:",
      '• From: da nang airport',
      '• To: Hoi An',
      '• Pickup time: 15 Dec 2026 08:00',
      '• Flight number: ',
      '• Passengers: 2',
    ]);
  });

  it('AC5 adds no flight number when only To is an airport', () => {
    expect(build('en', { from: 'Hoi An', to: 'Da Nang Airport' })).not.toContain('Flight number');
  });

  it('AC6 keeps the line of each empty field, empty after its colon, and drops it from the summary', () => {
    expect(build('vi', { from: '', pickupTime: '' }).split('\n')).toEqual([
      'Xin chào Lantern Drivers, tôi muốn đặt xe riêng:',
      '• Từ: ',
      '• Đến: Hội An',
      '• Thời gian đón: ',
      '• Số khách: 2',
      'Private car request: to Hoi An, 2 passengers.',
    ]);
  });

  it('AC6 writes "from {fromEn}" when only From has a place', () => {
    expect(build('vi', { to: '   ' }).split('\n').slice(2)).toEqual([
      '• Đến: ',
      '• Thời gian đón: 15/12/2026 08:00',
      '• Số khách: 2',
      'Private car request: from Hue, 15 Dec 2026 08:00, 2 passengers.',
    ]);
  });

  it('AC6 keeps only the passengers in the summary when every other field is empty', () => {
    expect(build('ja', { from: '', to: '', pickupTime: '' }).split('\n')).toEqual([
      'こんにちは Lantern Drivers、専用車を予約したいです：',
      '• 出発地：',
      '• 目的地：',
      '• お迎え日時：',
      '• 人数：2',
      'Private car request: 2 passengers.',
    ]);
  });

  it('AC6 takes a pickup time that is no date and time as empty', () => {
    expect(build('en', { pickupTime: '2026-02-30T08:00' })).toContain('• Pickup time: \n');
  });

  it('writes "1 passenger" in the summary for one guest', () => {
    expect(build('ko', { passengers: 1 }).split('\n').at(-1)).toBe(
      'Private car request: Hue → Hoi An, 15 Dec 2026 08:00, 1 passenger.',
    );
  });

  it('keeps in the summary, word for word, a place that is not in the list', () => {
    expect(build('fr', { from: 'Four Seasons The Nam Hai' }).split('\n').at(-1)).toBe(
      'Private car request: Four Seasons The Nam Hai → Hoi An, 15 Dec 2026 08:00, 2 passengers.',
    );
  });

  it('uses the English name in the summary for a place typed with no accents', () => {
    expect(build('vi', { from: 'hue', to: 'HOI AN' }).split('\n').at(-1)).toBe(SUMMARY_AC2);
  });

  it('drops the spaces at both ends of what the guest typed', () => {
    expect(build('en', { from: '  Hue  ', to: '\tHoi An ' })).toContain(
      '• From: Hue\n• To: Hoi An\n',
    );
  });

  it('takes the brand of the configuration', () => {
    expect(
      buildWhatsAppMessage(tripIn('en'), PLACES.en, { ...textOf('en'), brand: 'Other Brand' }),
    ).toMatch(/^Hello Other Brand, /);
  });
});

describe('formatPickupTime', () => {
  const pickup = { year: 2027, month: 1, day: 5, hour: 0, minute: 5 };

  it('writes dd/MM/yyyy HH:mm in Vietnamese', () => {
    expect(formatPickupTime(pickup, 'vi')).toBe('05/01/2027 00:05');
  });

  it('writes d MMM yyyy HH:mm in English, the month in English whatever the device', () => {
    expect(formatPickupTime(pickup, 'en')).toBe('5 Jan 2027 00:05');
    expect(formatPickupTime({ ...pickup, month: 12, day: 31, hour: 23, minute: 59 }, 'en')).toBe(
      '31 Dec 2027 23:59',
    );
  });

  it('writes the other languages on a 24-hour clock, as the time of the field, whatever the time zone', () => {
    expect(formatPickupTime(pickup, 'ko')).toBe('2027년 1월 5일 00:05');
    expect(formatPickupTime(pickup, 'zh')).toBe('2027年1月5日 00:05');
    expect(formatPickupTime(pickup, 'ja')).toBe('2027年1月5日 00:05');
    expect(formatPickupTime(pickup, 'fr')).toBe('5 janvier 2027 à 00:05');
  });
});

describe('whatsAppMessageUrl', () => {
  const HREF = 'https://wa.me/15555550100';

  it('puts the message, encoded, in the text parameter of the link of the configuration', () => {
    const message = build('vi');
    const url = new URL(whatsAppMessageUrl(HREF, message));

    expect(`${url.origin}${url.pathname}`).toBe(HREF);
    expect([...url.searchParams.keys()]).toEqual(['text']);
    expect(url.searchParams.get('text')).toBe(message);
  });

  it('keeps what the guest typed inside the text parameter, whatever it holds', () => {
    const url = whatsAppMessageUrl(HREF, 'a&phone=1#x?y=2 /%');

    expect(url).toBe(`${HREF}?text=a%26phone%3D1%23x%3Fy%3D2%20%2F%25`);
    expect(new URL(url).searchParams.get('text')).toBe('a&phone=1#x?y=2 /%');
  });
});
