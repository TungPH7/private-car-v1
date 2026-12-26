// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { server } from '~/testing/msw/server';

// Epic PCAR-152. The FAQ on the web (API Contract "FAQ công khai" of the plan, NFR3, NFR4; AC9): the questions the api
// shows in a language, in a cache tagged info-pages for 15 minutes, with the last good answer of each language in memory
// for a later failure of the api, and `null` while the web has never read them.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const FAQ_URL = 'https://api.example.test/api/v1/faq';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

const QUESTION = {
  id: '01970000-0000-7000-8000-000000001001',
  group: 'booking',
  question: 'How do I book a car?',
  answer: 'Send us one message.',
};

function answerOf(locale: string) {
  return {
    locale,
    contentLocale: locale === 'ja' ? 'en' : locale,
    locales: ['en', 'vi', 'ko', 'zh', 'fr'],
    items: [QUESTION],
  };
}

const everyLanguage = http.get(FAQ_URL, ({ request }) =>
  HttpResponse.json(answerOf(new URL(request.url).searchParams.get('locale') ?? '')),
);

/** A fresh module each time, so the last good answers of one test do not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/info-pages/get-faq');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchFaq', () => {
  test('asks the api for the questions in the language of the page', async () => {
    const asked: string[] = [];
    server.use(
      http.get(FAQ_URL, ({ request }) => {
        const url = new URL(request.url);
        asked.push(`${url.pathname}${url.search}`);
        return HttpResponse.json(answerOf('ko'));
      }),
    );
    const { fetchFaq } = await loadModule();

    await expect(fetchFaq('ko')).resolves.toEqual(answerOf('ko'));
    expect(asked).toEqual(['/api/v1/faq?locale=ko']);
  });

  test('takes an answer with no question at all', async () => {
    const empty = { locale: 'en', contentLocale: 'en', locales: [], items: [] };
    server.use(http.get(FAQ_URL, () => HttpResponse.json(empty)));
    const { fetchFaq } = await loadModule();

    await expect(fetchFaq('en')).resolves.toEqual(empty);
  });

  test.each([
    ['an unknown language of the questions', { contentLocale: 'de' }],
    ['an unknown language in the list', { locales: ['en', 'de'] }],
    ['no list of questions', { items: undefined }],
    ['a question of an unknown group', { items: [{ ...QUESTION, group: 'visa' }] }],
    ['a question with no answer', { items: [{ ...QUESTION, answer: undefined }] }],
    ['the questions of another language', { locale: 'vi' }],
  ])('rejects a response with %s', async (_case, change) => {
    server.use(http.get(FAQ_URL, () => HttpResponse.json({ ...answerOf('en'), ...change })));
    const { fetchFaq } = await loadModule();

    await expect(fetchFaq('en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(FAQ_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(answerOf('en'));
      }),
    );
    const { fetchFaq } = await loadModule();

    await expect(fetchFaq('en', 20)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getFaq', () => {
  test('returns the questions of the api, tagged info-pages, for 15 minutes', async () => {
    server.use(everyLanguage);
    const { getFaq } = await loadModule();

    await expect(getFaq('en')).resolves.toEqual(answerOf('en'));
    expect(cacheTag).toHaveBeenCalledWith('info-pages');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test('NFR4 returns null for 60 seconds when the api fails and the web has never read the FAQ', async () => {
    server.use(http.get(FAQ_URL, () => HttpResponse.json({}, { status: 500 })));
    const { getFaq } = await loadModule();

    await expect(getFaq('en')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
  });

  test('NFR4 keeps the last good answer of each of the 6 languages for 60 seconds when the api fails later', async () => {
    server.use(everyLanguage);
    const { getFaq } = await loadModule();
    const { locales } = await import('~/config/i18n');
    for (const locale of locales) await getFaq(locale);
    cacheLife.mockClear();

    server.use(http.get(FAQ_URL, () => HttpResponse.error()));

    for (const locale of locales) await expect(getFaq(locale)).resolves.toEqual(answerOf(locale));
    expect(cacheLife).toHaveBeenCalledTimes(locales.length);
    expect(cacheLife).toHaveBeenCalledWith(FALLBACK_LIFE);
  });
});
