import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { type Locale } from '~/config/i18n';
import {
  carOpeningMessage,
  openingMessage,
  routeOpeningMessage,
  tourOpeningMessage,
} from '~/lib/chat/opening-message';

import en from '../../../messages/en.json';
import fr from '../../../messages/fr.json';
import ja from '../../../messages/ja.json';
import ko from '../../../messages/ko.json';
import vi from '../../../messages/vi.json';
import zh from '../../../messages/zh.json';

// The message written in advance for the chat apps (AC14 of PCAR-152): the opening message of the admin in the language
// of the page, with the name of the brand; on the page of a route or of a tour, its line; for the button of a car (AC4 of
// PCAR-154), the car; and on every page but /en, one line in English for the owner. The strings are the real files of messages, formatted by next-intl as the page does.

const MESSAGES = { en, vi, ko, zh, ja, fr } as const;

/** The opening messages the api starts with (V25 of its database). */
const settings = {
  brandName: 'Lantern Drivers',
  openingMessages: {
    en: "Hello {brand}, I'd like to book a private car.",
    vi: 'Xin chào {brand}, tôi muốn đặt xe riêng.',
    ko: '안녕하세요 {brand}, 전용 차량을 예약하고 싶습니다.',
    zh: '您好 {brand}，我想预订包车。',
    ja: 'こんにちは {brand}、専用車を予約したいです。',
    fr: 'Bonjour {brand}, je souhaite réserver une voiture privée.',
  },
};

const OPENING: Record<Locale, string> = {
  en: "Hello Lantern Drivers, I'd like to book a private car.",
  vi: 'Xin chào Lantern Drivers, tôi muốn đặt xe riêng.',
  ko: '안녕하세요 Lantern Drivers, 전용 차량을 예약하고 싶습니다.',
  zh: '您好 Lantern Drivers，我想预订包车。',
  ja: 'こんにちは Lantern Drivers、専用車を予約したいです。',
  fr: 'Bonjour Lantern Drivers, je souhaite réserver une voiture privée.',
};

// Each language has the keys of en.json (messages.test.ts), so its translator takes the types of en.
const routeLine = (locale: Locale) =>
  createTranslator({
    locale,
    messages: MESSAGES[locale] as typeof en,
    namespace: 'MessageBar.message',
  });
const tourLine = (locale: Locale) =>
  createTranslator({
    locale,
    messages: MESSAGES[locale] as typeof en,
    namespace: 'TripBooking.message',
  });

const hueToHoiAn = (hue: string, hoiAn: string) => ({
  origin: { name: hue, nameEn: 'Hue' },
  destination: { name: hoiAn, nameEn: 'Hoi An' },
});

describe('openingMessage', () => {
  it.each(Object.entries(OPENING))(
    'AC14 fills the name of the brand into the message of the language: %s',
    (locale, expected) => {
      expect(openingMessage(settings, locale as Locale)).toBe(expected);
    },
  );

  it('AC14 has no message in a language the api sends none for, as with an older api', () => {
    expect(openingMessage({ ...settings, openingMessages: {} }, 'en')).toBeUndefined();
  });
});

describe('routeOpeningMessage', () => {
  it('AC14 writes the example of the SPEC on /vi, word for word', () => {
    expect(routeOpeningMessage(settings, 'vi', hueToHoiAn('Huế', 'Hội An'), routeLine('vi'))).toBe(
      'Xin chào Lantern Drivers, tôi muốn đặt xe riêng.\n• Từ: Huế\n• Đến: Hội An\nPrivate car request: Hue → Hoi An.',
    );
  });

  it.each([
    ['en', hueToHoiAn('Hue', 'Hoi An'), ['• From: Hue', '• To: Hoi An']],
    [
      'ko',
      hueToHoiAn('후에', '호이안'),
      ['• 출발: 후에', '• 도착: 호이안', 'Private car request: Hue → Hoi An.'],
    ],
    [
      'zh',
      hueToHoiAn('顺化', '会安'),
      ['• 出发地：顺化', '• 目的地：会安', 'Private car request: Hue → Hoi An.'],
    ],
    [
      'ja',
      hueToHoiAn('フエ', 'ホイアン'),
      ['• 出発地：フエ', '• 目的地：ホイアン', 'Private car request: Hue → Hoi An.'],
    ],
    [
      'fr',
      hueToHoiAn('Hué', 'Hoi An'),
      ['• Départ : Hué', '• Arrivée : Hoi An', 'Private car request: Hue → Hoi An.'],
    ],
  ] as const)(
    'AC14 adds the two places, then the English line on every page but /en: %s',
    (locale, route, lines) => {
      expect(routeOpeningMessage(settings, locale, route, routeLine(locale))).toBe(
        [OPENING[locale], ...lines].join('\n'),
      );
    },
  );

  it('AC14 has no message when the language has no opening message', () => {
    expect(
      routeOpeningMessage(
        { ...settings, openingMessages: {} },
        'vi',
        hueToHoiAn('Huế', 'Hội An'),
        routeLine('vi'),
      ),
    ).toBeUndefined();
  });
});

describe('tourOpeningMessage', () => {
  const NAME_EN = 'Hue City Tour – 3 Sites';

  it.each([
    ['en', NAME_EN, [`• Tour: ${NAME_EN}`]],
    ['vi', 'Tour Huế 3 điểm', ['• Tour: Tour Huế 3 điểm', `Day trip request: ${NAME_EN}.`]],
    ['ko', '후에 시티 투어', ['• 투어: 후에 시티 투어', `Day trip request: ${NAME_EN}.`]],
    ['zh', '顺化一日游', ['• 一日游：顺化一日游', `Day trip request: ${NAME_EN}.`]],
    ['ja', 'フエ市内ツアー', ['• ツアー：フエ市内ツアー', `Day trip request: ${NAME_EN}.`]],
    ['fr', 'Visite de Hué', ['• Excursion : Visite de Hué', `Day trip request: ${NAME_EN}.`]],
  ] as const)(
    'AC14 adds the tour, then the English line on every page but /en: %s',
    (locale, name, lines) => {
      expect(
        tourOpeningMessage(settings, locale, { name, nameEn: NAME_EN }, tourLine(locale)),
      ).toBe([OPENING[locale], ...lines].join('\n'));
    },
  );

  it('AC14 leaves the English line out for a tour with no English name', () => {
    expect(
      tourOpeningMessage(settings, 'vi', { name: 'Tour Huế', nameEn: null }, tourLine('vi')),
    ).toBe(`${OPENING.vi}\n• Tour: Tour Huế`);
  });

  it('AC14 has no message when the language has no opening message', () => {
    expect(
      tourOpeningMessage(
        { ...settings, openingMessages: {} },
        'vi',
        { name: 'Tour Huế', nameEn: null },
        tourLine('vi'),
      ),
    ).toBeUndefined();
  });
});

describe('carOpeningMessage', () => {
  it('AC4 of PCAR-154 writes the example of the SPEC on /vi, word for word', () => {
    expect(carOpeningMessage(settings, 'vi', 'seat-4', tourLine('vi'))).toBe(
      'Xin chào Lantern Drivers, tôi muốn đặt xe riêng.\n• Loại xe: Xe 4 chỗ\nPrivate car request: 4-seat car.',
    );
  });

  it.each([
    ['en', ['• Car: 7-seat car']],
    ['vi', ['• Loại xe: Xe 7 chỗ', 'Private car request: 7-seat car.']],
    ['ko', ['• 차량: 7인승 차량', 'Private car request: 7-seat car.']],
    ['zh', ['• 车型：7座车', 'Private car request: 7-seat car.']],
    ['ja', ['• 車種：7人乗りの車', 'Private car request: 7-seat car.']],
    ['fr', ['• Véhicule : voiture de 7 places', 'Private car request: 7-seat car.']],
  ] as const)(
    'AC4 of PCAR-154 adds the car, then the English line on every page but /en: %s',
    (locale, lines) => {
      expect(carOpeningMessage(settings, locale, 'seat-7', tourLine(locale))).toBe(
        [OPENING[locale], ...lines].join('\n'),
      );
    },
  );

  it('AC4 of PCAR-154 has no message when the language has no opening message', () => {
    expect(
      carOpeningMessage({ ...settings, openingMessages: {} }, 'vi', 'seat-4', tourLine('vi')),
    ).toBeUndefined();
  });
});
