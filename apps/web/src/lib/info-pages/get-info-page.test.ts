// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { server } from '~/testing/msw/server';

// Epic PCAR-152. The information pages on the web (API Contract "Trang thông tin công khai" of the plan, NFR3, NFR4):
// read from the api into a cache tagged info-pages for 15 minutes, with the last good answer of each page and language
// in memory for a later failure of the api, and `null` while the web has never read a page. The api is the URL of
// vitest.config.ts.

const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const PAGE_URL = 'https://api.example.test/api/v1/info-pages/:page';

const FRESH_LIFE = { revalidate: 900 };
const FALLBACK_LIFE = { revalidate: 60, expire: 60 };

function answerOf(page: string, locale: string) {
  return {
    page,
    locale,
    contentLocale: locale === 'ja' ? 'en' : locale,
    locales: ['en', 'vi', 'ko', 'zh', 'fr'],
    title: `${page} in ${locale}`,
    seoDescription: 'What {brand} does.',
    body: '## One\n\nText',
    contentUpdatedAt: '2026-12-26T17:08:00.373588Z',
    image: null,
  };
}

const everyPage = http.get(PAGE_URL, ({ params, request }) =>
  HttpResponse.json(
    answerOf(String(params.page), new URL(request.url).searchParams.get('locale') ?? ''),
  ),
);

/** A fresh module each time, so the last good pages of one test do not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/info-pages/get-info-page');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchInfoPage', () => {
  test('asks the api for the page in the language of the web page', async () => {
    const asked: string[] = [];
    server.use(
      http.get(PAGE_URL, ({ request }) => {
        const url = new URL(request.url);
        asked.push(`${url.pathname}${url.search}`);
        return HttpResponse.json(answerOf('terms', 'ko'));
      }),
    );
    const { fetchInfoPage } = await loadModule();

    await expect(fetchInfoPage('terms', 'ko')).resolves.toEqual(answerOf('terms', 'ko'));
    expect(asked).toEqual(['/api/v1/info-pages/terms?locale=ko']);
  });

  test.each([
    ['an unknown language of the content', { contentLocale: 'de' }],
    ['an unknown language in the list', { locales: ['en', 'de'] }],
    ['no language at all', { locales: [] }],
    ['no body', { body: undefined }],
    ['a date of another format', { contentUpdatedAt: 'yesterday' }],
    ['an unknown page', { page: 'contact' }],
    ['an image with a key that is no key', { image: { key: '../x', width: 1, height: 1 } }],
  ])('rejects a response with %s', async (_case, change) => {
    server.use(
      http.get(PAGE_URL, () => HttpResponse.json({ ...answerOf('terms', 'en'), ...change })),
    );
    const { fetchInfoPage } = await loadModule();

    await expect(fetchInfoPage('terms', 'en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test.each([
    ['another page', answerOf('about', 'en')],
    ['another language', answerOf('terms', 'vi')],
  ])('rejects the answer of %s', async (_case, body) => {
    server.use(http.get(PAGE_URL, () => HttpResponse.json(body)));
    const { fetchInfoPage } = await loadModule();

    await expect(fetchInfoPage('terms', 'en')).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(PAGE_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(answerOf('terms', 'en'));
      }),
    );
    const { fetchInfoPage } = await loadModule();

    await expect(fetchInfoPage('terms', 'en', 20)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getInfoPage', () => {
  test('returns the page of the api, tagged info-pages, for 15 minutes', async () => {
    server.use(everyPage);
    const { getInfoPage } = await loadModule();

    await expect(getInfoPage('terms', 'en')).resolves.toEqual(answerOf('terms', 'en'));
    expect(cacheTag).toHaveBeenCalledWith('info-pages');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FRESH_LIFE);
  });

  test.each([404, 500])(
    'NFR4 returns null for 60 seconds when the api answers %i and the web has never read the page',
    async (status) => {
      server.use(http.get(PAGE_URL, () => HttpResponse.json({}, { status })));
      const { getInfoPage } = await loadModule();

      await expect(getInfoPage('terms', 'en')).resolves.toBeNull();
      expect(cacheLife).toHaveBeenCalledExactlyOnceWith(FALLBACK_LIFE);
    },
  );

  test('NFR4 keeps the last good answer of each page and language for 60 seconds when the api fails later', async () => {
    server.use(everyPage);
    const { getInfoPage } = await loadModule();
    await getInfoPage('terms', 'en');
    await getInfoPage('privacy-policy', 'vi');
    cacheLife.mockClear();

    server.use(http.get(PAGE_URL, () => HttpResponse.error()));

    await expect(getInfoPage('terms', 'en')).resolves.toEqual(answerOf('terms', 'en'));
    await expect(getInfoPage('privacy-policy', 'vi')).resolves.toEqual(
      answerOf('privacy-policy', 'vi'),
    );
    await expect(getInfoPage('terms', 'vi')).resolves.toBeNull();
    expect(cacheLife).toHaveBeenCalledTimes(3);
    expect(cacheLife).toHaveBeenCalledWith(FALLBACK_LIFE);
  });

  test('NFR4 has room for the 5 pages in the 6 languages', async () => {
    server.use(everyPage);
    const { getInfoPage } = await loadModule();
    const { infoPageCodes } = await import('~/lib/info-pages/info-page-schema');
    const { locales } = await import('~/config/i18n');
    const all = infoPageCodes.flatMap((page) => locales.map((locale) => [page, locale] as const));
    expect(all).toHaveLength(30);
    for (const [page, locale] of all) await getInfoPage(page, locale);

    server.use(http.get(PAGE_URL, () => HttpResponse.error()));

    for (const [page, locale] of all) {
      await expect(getInfoPage(page, locale)).resolves.toMatchObject({ page, locale });
    }
  });
});
