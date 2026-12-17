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

const english = new Map(leaves(readMessages(defaultLocale)));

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
  price: '₫1,200,000 (~$46)',
  vehicles: 'both',
  // The airport pickup of a route page (Story PCAR-70): the name of the airport, and the number of a step.
  airport: 'Airport name',
  step: 1,
  accent: (chunks: string) => chunks,
  wbr: () => '',
};

describe.each(locales)('messages/%s.json', (locale) => {
  const messages = readMessages(locale);
  const strings = new Map(leaves(messages));

  test('has exactly the keys of en.json', () => {
    expect([...strings.keys()].sort()).toEqual([...english.keys()].sort());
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
        ([key, text]) => english.get(key) === text,
      );

      expect(untranslated).toEqual([]);
    });
  },
);
