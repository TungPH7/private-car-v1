// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createTranslator } from 'next-intl';
import { describe, expect, test } from 'vitest';

import { defaultLocale, locales } from '~/config/i18n';

// The six files of messages of the web (story "Sáu ngôn ngữ trên web" of the SPEC of PCAR-8): every language has every
// key of en.json, each one a real translation, so no string of the interface shows as a raw key or in English on a page
// of another language (AC17).

type MessageTree = { [key: string]: string | MessageTree };

const readMessages = (locale: string) =>
  JSON.parse(
    readFileSync(fileURLToPath(new URL(`../../messages/${locale}.json`, import.meta.url)), 'utf8'),
  ) as MessageTree;

/** Every leaf of a tree of messages, as `Namespace.key` and its string. */
function leaves(tree: MessageTree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : leaves(value, `${prefix}${key}.`),
  );
}

/**
 * The keys that only en.json has: the English summary line at the end of the WhatsApp message of the message bar (story
 * "Thanh nhắn WhatsApp ở trang chủ" of the SPEC of PCAR-52) and of the booking forms ("Chuỗi của hai tin" of the SPEC of
 * PCAR-104). It is English on every page, for the owner to read whatever the language of the guest, so no other language
 * translates it; the server part of the bar and of the forms takes it from en.json.
 */
const ENGLISH_ONLY_PREFIXES = ['MessageBar.summary.', 'TripBooking.summary.'];

/**
 * The strings the SPEC writes the same in two languages, word for word, as `locale:key`, and the proper names French
 * writes as English does.
 */
const SAME_AS_ENGLISH = new Set([
  // Epic PCAR-154: the alt of the photo of a car joins two values, Wi-Fi is Wi-Fi, and French writes these places as
  // English does.
  'vi:Cars.imageAlt',
  'ko:Cars.imageAlt',
  'vi:Cars.amenities.wifi',
  'ja:Cars.amenities.wifi',
  'fr:Cars.amenities.wifi',
  'fr:Drivers.places.da-nang',
  'fr:Drivers.places.hoi-an',
  'fr:Drivers.places.quang-tri',
  'fr:Drivers.places.quang-binh',
  'vi:ChatChooser.button',
  'vi:Contact.email',
  'vi:TripBooking.message.tour',
  'fr:HourlyHire.area.daNang',
  'fr:HourlyHire.area.hoiAn',
  'fr:InfoPages.about.place.daNang',
  'fr:InfoPages.about.place.hoiAn',
  'fr:InfoPages.about.place.quangTri',
  'fr:InfoPages.about.place.quangBinh',
  // As the French artboard of USR-INFO04 (Epic PCAR-152) writes it.
  'fr:InfoPages.name.faq',
]);

const allEnglish = leaves(readMessages(defaultLocale));
const english = new Map(allEnglish);
/** The keys every language has. */
const translatedKeys = allEnglish
  .map(([key]) => key)
  .filter((key) => !ENGLISH_ONLY_PREFIXES.some((prefix) => key.startsWith(prefix)))
  .sort();

// One value for every ICU argument the messages use, and a function for every tag of rich text, such as the highlighted
// words of the H1 of the home page; an argument a message does not use is ignored.
const SAMPLE_VALUES = {
  count: 3,
  locale: 'xx',
  language: 'Language name',
  brand: 'Brand name',
  usd: 46,
  // The route pages (Epic PCAR-52): the places, the time, the distance, the price and the cars with a price.
  from: 'Origin',
  to: 'Destination',
  duration: '≈ 3 hours',
  distance: '120',
  price: '1,200,000 VND (~$46)',
  vehicles: 'both',
  // The airport pickup of a route page (Story PCAR-70): the name of the airport.
  airport: 'Airport name',
  // The stops of a route page (Story PCAR-145): the number of a stop, and how many there are.
  n: 1,
  total: 3,
  // The WhatsApp message of the message bar (Story PCAR-77): the time, the passengers, and the parts of the summary.
  pickup: '15/12/2026 08:00',
  passengers: '2',
  details: 'Hue → Hoi An, 2 passengers',
  // The cards of the day trips (Epic PCAR-104): the start city of a tour.
  city: 'City name',
  // The summary sentence of a tour page (Story PCAR-112): the places of its itinerary, and how many it names.
  sites: 'Place A, Place B and Place C',
  siteCount: 3,
  // The booking forms (Epic PCAR-104, Story PCAR-117): the tour or the package, the date and the car.
  tour: 'Tour name',
  hours: 4,
  km: 50,
  date: '15/12/2026',
  car: '4-seat car',
  // The photo of a car (Epic PCAR-154): the model the admin writes.
  model: 'Toyota Vios or similar',
  // The profile of a driver (Epic PCAR-154): where they live.
  place: 'Place name',
  // The date of a policy (Epic PCAR-152), in its <time>.
  time: (chunks: string) => chunks,
  accent: (chunks: string) => chunks,
  wbr: () => '',
};

describe.each(locales)('messages/%s.json', (locale) => {
  const messages = readMessages(locale);
  const strings = new Map(leaves(messages));

  test('has exactly the keys of en.json, but the English-only ones', () => {
    expect([...strings.keys()].sort()).toEqual(
      locale === defaultLocale ? [...english.keys()].sort() : translatedKeys,
    );
  });

  test('has no empty string, and keeps its text in Unicode NFC', () => {
    for (const [key, text] of strings) {
      expect(text.trim(), key).not.toBe('');
      expect(text, key).toBe(text.normalize('NFC'));
    }
  });

  test('formats every message with next-intl, ICU plurals, arguments and tags included', () => {
    const errors: string[] = [];
    const translate = createTranslator({
      locale,
      messages,
      onError: (error) => errors.push(error.message),
    }) as unknown as { markup: (key: string, values: typeof SAMPLE_VALUES) => string };

    for (const key of strings.keys()) {
      expect(translate.markup(key, SAMPLE_VALUES), key).not.toBe(key);
    }
    expect(errors).toEqual([]);
  });
});

describe.each(locales.filter((locale) => locale !== defaultLocale))(
  'messages/%s.json',
  (locale) => {
    test('translates every string of en.json', () => {
      const untranslated = leaves(readMessages(locale)).filter(
        ([key, text]) => english.get(key) === text && !SAME_AS_ENGLISH.has(`${locale}:${key}`),
      );

      expect(untranslated).toEqual([]);
    });
  },
);
