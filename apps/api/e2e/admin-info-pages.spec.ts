import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken } from './support/access-token';

// Epic PCAR-152. AC18, AC19 and AC30, the part of PCAR-169: GET and PUT /api/v1/admin/info-pages. The admin reads the
// five pages and saves one; a save with a wrong field, or with a version that is not the saved one, answers 400 or 409
// and saves nothing. e2e/info-and-contact-access.spec.ts has the 401 and the 403 of AC30, but for the save that would
// have gone through, which is here.
// All of them need a token no environment gives a test: they are tagged @local and run on the api started here, with a
// token signed by the key of that api (support/access-token.ts).
// info-pages.spec.ts reads the drafts of the same api at the same time, so the one save that goes through sends back
// the content it read. A save that changes the web, and the one of a language without content (AC5), are in
// AdminInfoPageIntegrationTest on a real Postgres, and across the two apps in e2e/info-pages.spec.ts at the root.

const PATH = '/api/v1/admin/info-pages';
const PERMISSION = 'info-page:manage';
const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;

type Translation = { title: string; seoDescription: string; body: string };
type Translations = Record<string, Translation | null>;
type AdminInfoPage = {
  page: string;
  image: { id: string } | null;
  translations: Translations;
  contentUpdatedAt: string;
  version: number;
};

/** The token of an admin with `permissions`; without the signing key of the local api the test is skipped. */
function tokenWith(permissions: readonly string[]): string {
  const admin = adminAccessToken(permissions);
  test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
  return admin.ok ? admin.token : '';
}

async function read(request: APIRequestContext, page: string, token: string): Promise<AdminInfoPage> {
  const response = await request.get(`${PATH}/${page}`, { headers: { 'X-Access-Token': token } });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminInfoPage;
}

function save(request: APIRequestContext, page: string, token: string, data: unknown) {
  return request.put(`${PATH}/${page}`, { headers: { 'X-Access-Token': token }, data });
}

async function expectProblem(response: Awaited<ReturnType<typeof save>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  const problem = await response.json();
  expect(problem.code).toBe(code);
  return problem as { errors?: { field: string }[] };
}

test('AC18 the admin reads the five pages with their languages and their last save', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);

  const response = await request.get(PATH, { headers: { 'X-Access-Token': token } });

  expect(response.status()).toBe(200);
  const list = (await response.json()) as {
    pages: { page: string; locales: string[]; contentUpdatedAt: string }[];
    faqItemCount: number;
  };
  expect(list.pages.map(({ page }) => page)).toEqual([
    'about',
    'how-booking-works',
    'cancellation-policy',
    'privacy-policy',
    'terms',
  ]);
  for (const { page, locales, contentUpdatedAt } of list.pages) {
    expect(locales, page).toContain('en');
    expect(Number.isNaN(Date.parse(contentUpdatedAt)), page).toBe(false);
  }
  expect(Number.isInteger(list.faqItemCount)).toBe(true);
});

test('AC18 a save keeps the content sent and gives the web a new "Last updated"', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);
  const before = await read(request, 'how-booking-works', token);

  const response = await save(request, 'how-booking-works', token, {
    imageId: null,
    translations: before.translations,
    version: before.version,
  });

  expect(response.status()).toBe(200);
  const saved = (await response.json()) as AdminInfoPage;
  expect(Object.keys(saved.translations)).toEqual([...LOCALES]);
  expect(saved.translations).toEqual(before.translations);
  expect(saved.version).toBe(before.version + 1);
  expect(Date.parse(saved.contentUpdatedAt)).toBeGreaterThan(Date.parse(before.contentUpdatedAt));
  const web = await request.get('/api/v1/info-pages/how-booking-works?locale=vi');
  expect(web.status()).toBe(200);
  expect(await web.json()).toMatchObject({
    ...before.translations['vi'],
    contentUpdatedAt: saved.contentUpdatedAt,
  });
});

test.describe('the api refuses a wrong save of an information page', () => {
  const RIGHT: Translation = { title: 'AC19 title', seoDescription: 'AC19 description', body: 'AC19 body' };
  const WRONG: { name: string; change: Translations; fields: string[]; imageId?: string }[] = [
    {
      name: 'an English title left blank',
      change: { en: { ...RIGHT, title: ' ' } },
      fields: ['translations.en.title'],
    },
    {
      name: 'no English at all',
      change: { en: null },
      fields: ['translations.en.title', 'translations.en.seoDescription', 'translations.en.body'],
    },
    {
      name: 'a Japanese version with only a title',
      change: { ja: { ...RIGHT, seoDescription: '', body: '' } },
      fields: ['translations.ja.seoDescription', 'translations.ja.body'],
    },
    {
      name: 'a javascript link',
      change: { vi: { ...RIGHT, body: '[x](javascript:alert(1))' } },
      fields: ['translations.vi.body'],
    },
    {
      name: 'a link to another host without https',
      change: { fr: { ...RIGHT, body: '[x](//example.test)' } },
      fields: ['translations.fr.body'],
    },
    {
      name: 'a title of 121 characters',
      change: { en: { ...RIGHT, title: 'a'.repeat(121) } },
      fields: ['translations.en.title'],
    },
    { name: 'an image on a page without one', change: {}, imageId: randomUUID(), fields: ['imageId'] },
  ];

  for (const { name, change, fields, imageId } of WRONG) {
    test(`AC19 a save with ${name} gets 400 at its field and saves nothing`, { tag: '@local' }, async ({ request }) => {
      const token = tokenWith([PERMISSION]);
      const before = await read(request, 'terms', token);

      const problem = await expectProblem(
        await save(request, 'terms', token, {
          imageId: imageId ?? null,
          translations: { ...before.translations, ...change },
          version: before.version,
        }),
        400,
        'VALIDATION_FAILED',
      );

      expect(problem.errors?.map(({ field }) => field)).toEqual(fields);
      expect(await read(request, 'terms', token)).toEqual(before);
    });
  }

  test('AC19 a save over a version that is not the saved one gets 409 and saves nothing', { tag: '@local' }, async ({
    request,
  }) => {
    const token = tokenWith([PERMISSION]);
    const before = await read(request, 'terms', token);

    // No save ever gave a page a negative version.
    await expectProblem(
      await save(request, 'terms', token, {
        imageId: null,
        translations: { ...before.translations, en: RIGHT },
        version: -1,
      }),
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
    );

    expect(await read(request, 'terms', token)).toEqual(before);
  });
});

test('AC30 a right save with a token of another permission gets 403 and saves nothing', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);
  const other = tokenWith(['site-settings:manage']);
  const before = await read(request, 'terms', token);

  await expectProblem(
    await save(request, 'terms', other, { imageId: null, translations: before.translations, version: before.version }),
    403,
    'ACCESS_DENIED',
  );

  expect(await read(request, 'terms', token)).toEqual(before);
});

test('PCAR-169 an unknown page gets 404', { tag: '@local' }, async ({ request }) => {
  const token = tokenWith([PERMISSION]);

  const response = await request.get(`${PATH}/contact`, { headers: { 'X-Access-Token': token } });

  expect(response.status()).toBe(404);
  expect((await response.json()).code).toBe('RESOURCE_NOT_FOUND');
});
