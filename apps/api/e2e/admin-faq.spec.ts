import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import { adminAccessToken } from './support/access-token';

// Epic PCAR-152. AC20, AC21 and AC30, the part of PCAR-171: /api/v1/admin/faq-items and /api/v1/admin/faq-list. The
// admin adds, edits, turns off, moves and deletes a question and the web reads it; a wrong field gets 400 and an old
// version 409, and neither saves anything. e2e/info-and-contact-access.spec.ts has the 401 and the 403 of AC30, but for
// the save that would have gone through, which is here.
// All of them need a token no environment gives a test: they are tagged @local and run on the api started here, with a
// token signed by the key of that api (support/access-token.ts).
// faq.spec.ts reads the drafts of the same api at the same time, so these tests save only questions they add, in the
// group airport, and delete them. They change one list, so they run one after the other. The limit of 60 questions and
// two saves at once are in AdminFaqIntegrationTest on a real Postgres.

const ITEMS = '/api/v1/admin/faq-items';
const LIST = '/api/v1/admin/faq-list';
const PERMISSION = 'info-page:manage';
const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;

type Translation = { question: string; answer: string };
type Translations = Record<string, Translation | null>;
type FaqItemInput = { group: string | null; isVisible: boolean; translations: Translations };
type AdminFaqItem = FaqItemInput & { id: string; version: number };

test.describe.configure({ mode: 'serial' });

/** The token of an admin with `permissions`; without the signing key of the local api the test is skipped. */
function tokenWith(permissions: readonly string[]): string {
  const admin = adminAccessToken(permissions);
  test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
  return admin.ok ? admin.token : '';
}

const as = (token: string) => ({ 'X-Access-Token': token });

const question = (text: string, translations: Translations = {}): FaqItemInput => ({
  group: 'airport',
  isVisible: true,
  translations: {
    ...Object.fromEntries(LOCALES.map((locale) => [locale, null])),
    en: { question: text, answer: 'An answer of a test. See our [contact page](/contact).' },
    ...translations,
  },
});

async function readAll(request: APIRequestContext, token: string): Promise<AdminFaqItem[]> {
  const response = await request.get(ITEMS, { headers: as(token) });
  expect(response.status()).toBe(200);
  return ((await response.json()) as { items: AdminFaqItem[] }).items;
}

/** The questions the web shows at `locale`, in its order. */
async function onTheWeb(request: APIRequestContext, locale: string): Promise<string[]> {
  const response = await request.get(`/api/v1/faq?locale=${locale}`);
  expect(response.status()).toBe(200);
  return ((await response.json()) as { items: Translation[] }).items.map((item) => item.question);
}

/** Adds the questions, gives them to `use`, and deletes them whatever happens. */
async function withQuestions(
  request: APIRequestContext,
  token: string,
  texts: string[],
  use: (added: AdminFaqItem[]) => Promise<void>,
): Promise<void> {
  const added: AdminFaqItem[] = [];
  try {
    for (const text of texts) {
      const response = await request.post(ITEMS, { headers: as(token), data: question(text) });
      expect(response.status()).toBe(201);
      added.push((await response.json()) as AdminFaqItem);
    }
    await use(added);
  } finally {
    for (const { id } of added) await request.delete(`${ITEMS}/${id}`, { headers: as(token) });
  }
}

const listOf = (items: AdminFaqItem[]) => items.map(({ id, isVisible, version }) => ({ id, isVisible, version }));

function saveList(request: APIRequestContext, token: string, items: AdminFaqItem[]) {
  return request.put(LIST, { headers: as(token), data: { items: listOf(items) } });
}

async function expectProblem(response: APIResponse, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  const problem = (await response.json()) as { code: string; errors?: { field: string }[] };
  expect(problem.code).toBe(code);
  return problem;
}

test('AC20 a question added, edited and deleted in the admin changes on the web', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);

  await withQuestions(request, token, ['AC20 added?'], async ([added]) => {
    if (!added) return;
    expect((await onTheWeb(request, 'en')).filter((text) => text === 'AC20 added?')).toHaveLength(1);
    expect(await onTheWeb(request, 'fr')).not.toContain('AC20 modifiée ?');

    const { id, version } = added;
    const edited = await request.put(`${ITEMS}/${id}`, {
      headers: as(token),
      data: { ...question('AC20 edited?', { fr: { question: 'AC20 modifiée ?', answer: 'Oui.' } }), version },
    });

    expect(edited.status()).toBe(200);
    expect(((await edited.json()) as AdminFaqItem).version).toBe(version + 1);
    expect(await onTheWeb(request, 'en')).toContain('AC20 edited?');
    expect(await onTheWeb(request, 'fr')).toContain('AC20 modifiée ?');

    expect((await request.delete(`${ITEMS}/${id}`, { headers: as(token) })).status()).toBe(204);
    expect(await onTheWeb(request, 'en')).not.toContain('AC20 edited?');
    await expectProblem(await request.delete(`${ITEMS}/${id}`, { headers: as(token) }), 404, 'RESOURCE_NOT_FOUND');
  });
});

test('AC20 a new order and a question turned off change on the web', { tag: '@local' }, async ({ request }) => {
  const token = tokenWith([PERMISSION]);

  await withQuestions(request, token, ['AC20 one?', 'AC20 two?', 'AC20 three?'], async (added) => {
    const ours = new Set(added.map(({ id }) => id));
    const before = await readAll(request, token);
    const [one, two, three] = before.filter(({ id }) => ours.has(id));
    if (!one || !two || !three) throw new Error('The three questions are not in the list');
    const moved = [three, one, { ...two, isVisible: false }];
    const places = before.map((item) => (ours.has(item.id) ? moved.shift() : item));

    expect((await saveList(request, token, places as AdminFaqItem[])).status()).toBe(204);

    const shown = (await onTheWeb(request, 'en')).filter((text) => text.startsWith('AC20 '));
    expect(shown).toEqual(['AC20 three?', 'AC20 one?']);
    // The questions that did not change keep their version, so a later migration may still correct a draft.
    const others = (items: AdminFaqItem[]) => items.filter(({ id }) => !ours.has(id));
    expect(others(await readAll(request, token))).toEqual(others(before));
  });
});

test('AC20 a tab loaded before another one turned a question off gets 409, and it stays off', {
  tag: '@local',
}, async ({ request }) => {
  const token = tokenWith([PERMISSION]);

  await withQuestions(request, token, ['AC20 off?', 'AC20 first?', 'AC20 second?'], async ([off, first, second]) => {
    const tabB = await readAll(request, token);
    const tabA = tabB.map((item) => (item.id === off?.id ? { ...item, isVisible: false } : item));
    expect((await saveList(request, token, tabA)).status()).toBe(204);

    const swap = new Map([
      [first?.id, second],
      [second?.id, first],
    ]);
    const response = await saveList(request, token, tabB.map((item) => swap.get(item.id) ?? item));

    await expectProblem(response, 409, 'FAQ_LIST_STALE');
    const shown = (await onTheWeb(request, 'en')).filter((text) => text.startsWith('AC20 '));
    expect(shown).toEqual(['AC20 first?', 'AC20 second?']);
  });
});

test.describe('the api refuses a wrong question', () => {
  const EN: Translation = { question: 'AC21 question?', answer: 'AC21 answer' };
  const WRONG: { name: string; item: FaqItemInput; fields: string[] }[] = [
    { name: 'no group', item: { ...question('AC21'), group: null }, fields: ['group'] },
    {
      name: 'an English question left blank',
      item: question('AC21', { en: { ...EN, question: ' ' } }),
      fields: ['translations.en.question'],
    },
    {
      name: 'an English answer left blank',
      item: question('AC21', { en: { ...EN, answer: '' } }),
      fields: ['translations.en.answer'],
    },
    {
      name: 'a Japanese version with only a question',
      item: question('AC21', { ja: { ...EN, answer: '' } }),
      fields: ['translations.ja.answer'],
    },
    {
      name: 'a javascript link',
      item: question('AC21', { vi: { ...EN, answer: '[x](javascript:alert(1))' } }),
      fields: ['translations.vi.answer'],
    },
  ];

  for (const { name, item, fields } of WRONG) {
    test(`AC21 a question with ${name} gets 400 at its field and saves nothing`, { tag: '@local' }, async ({
      request,
    }) => {
      const token = tokenWith([PERMISSION]);
      const before = await readAll(request, token);
      const [first] = before;

      const requests = [
        await request.post(ITEMS, { headers: as(token), data: item }),
        await request.put(`${ITEMS}/${first?.id}`, { headers: as(token), data: { ...item, version: first?.version } }),
      ];

      for (const response of requests) {
        const problem = await expectProblem(response, 400, 'VALIDATION_FAILED');
        expect(problem.errors?.map(({ field }) => field)).toEqual(fields);
      }
      expect(await readAll(request, token)).toEqual(before);
    });
  }
});

test('AC30 right writes with a token of another permission get 403 and save nothing', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);
  const headers = as(tokenWith(['site-settings:manage']));
  const before = await readAll(request, token);
  const [first] = before;

  const responses = [
    await request.post(ITEMS, { headers, data: question('AC30 refused?') }),
    await request.put(`${ITEMS}/${first?.id}`, {
      headers,
      data: { ...question('AC30 refused?'), version: first?.version },
    }),
    await request.delete(`${ITEMS}/${first?.id}`, { headers }),
    await request.put(LIST, {
      headers,
      data: { items: listOf(before).map((item) => ({ ...item, isVisible: !item.isVisible })) },
    }),
  ];

  for (const response of responses) await expectProblem(response, 403, 'ACCESS_DENIED');
  expect(await readAll(request, token)).toEqual(before);
});
