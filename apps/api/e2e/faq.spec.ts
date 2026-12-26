import { expect, test, type APIRequestContext } from '@playwright/test';

// Epic PCAR-152, the part of the api (PCAR-167): the public FAQ, read without a token as the web does. V27 loads the
// drafts of the nine questions on every environment, and R__seed_dev_faq.sql one question that is off and one only in
// English on Development. FaqDraftsJdbcTest covers every condition of the SPEC in every answer, and
// PublicFaqIntegrationTest the language without a question and the FAQ without any, which no environment has here.
// The questions are found by their fixed ids. They hold as long as the owner keeps them, and on, in the admin.

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
const GROUPS = ['booking', 'prices', 'airport', 'changes'];

const id = (number: number) => `01970000-0000-7000-8000-00000000${number}`;
const DRAFTS = Array.from({ length: 9 }, (_, index) => id(1001 + index));
const OFF = id(1101);
const ENGLISH_ONLY = id(1102);

type FaqItem = { id: string; group: string; question: string; answer: string };
type Faq = { locale: string; contentLocale: string; locales: string[]; items: FaqItem[] };

async function read(request: APIRequestContext, locale: string): Promise<Faq> {
  const response = await request.get(`/api/v1/faq?locale=${locale}`);
  expect(response.status()).toBe(200);
  return (await response.json()) as Faq;
}

const ids = (faq: Faq) => faq.items.map((item) => item.id);

test('AC31 the FAQ has the nine questions of the design in the six languages', async ({ request }) => {
  for (const locale of LOCALES) {
    const faq = await read(request, locale);

    expect(Object.keys(faq).sort()).toEqual(['contentLocale', 'items', 'locale', 'locales']);
    expect(faq).toMatchObject({ locale, contentLocale: locale, locales: [...LOCALES] });
    expect(ids(faq), locale).toEqual(expect.arrayContaining(DRAFTS));
    for (const item of faq.items) {
      expect(Object.keys(item).sort()).toEqual(['answer', 'group', 'id', 'question']);
      expect(item.question).not.toBe('');
      expect(item.answer).not.toBe('');
    }
  }
});

test('AC31 the answers state the conditions of the SPEC in the six languages', async ({ request }) => {
  const numbersOf: [question: number, numbers: string[]][] = [
    [1002, ['1', '2']], // book 1–2 days ahead
    [1008, ['60']], // the driver waits 60 minutes after the flight lands
    [1009, ['24']], // free up to 24 hours before pickup
  ];
  for (const locale of LOCALES) {
    const { items } = await read(request, locale);
    const answer = (number: number) => items.find((item) => item.id === id(number))?.answer ?? '';

    for (const [question, numbers] of numbersOf) {
      expect([...new Set(answer(question).match(/\d+/g))].sort(), `${locale} ${question}`).toEqual(numbers);
    }
    expect(answer(1006), locale).toMatch(/VND.*USD|越南盾或美元/); // in cash, in VND or USD
    expect(answer(1009), locale).toContain('](/cancellation-policy)');
  }
});

test('AC8 the questions come by group: booking, prices, airport, changes', async ({ request }) => {
  const faq = await read(request, 'en');
  const groups = faq.items.map((item) => item.group);

  expect([...new Set(groups)]).toEqual(GROUPS);
  expect(groups).toEqual([...groups].sort((a, b) => GROUPS.indexOf(a) - GROUPS.indexOf(b)));
});

test('AC9 a question that is off is in no language, and one only in English is not in French', async ({ request }) => {
  const english = await read(request, 'en');
  test.skip(!ids(english).includes(ENGLISH_ONLY), 'No test questions here'); // reason: only Development has the seed
  const french = await read(request, 'fr');

  expect(ids(english)).not.toContain(OFF);
  expect(ids(french)).not.toContain(OFF);
  expect(ids(french)).not.toContain(ENGLISH_ONLY);
});

test('PCAR-167 an unknown language gets 400', async ({ request }) => {
  const response = await request.get('/api/v1/faq?locale=de');

  expect(response.status()).toBe(400);
  expect(await response.json()).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ field: 'locale' }] });
});
