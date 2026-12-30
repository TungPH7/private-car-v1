import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import { adminAccessToken } from './support/access-token';

// Epic PCAR-154. AC14, AC15, AC16, AC20 and AC22, the part of PCAR-193: GET, POST and PUT /api/v1/admin/drivers. The
// admin adds a driver, who goes last and hidden, and saves one; a save with a wrong field, or one that shows a driver
// who lacks a condition, answers 400 and saves nothing. e2e/fleet-access.spec.ts has the 401 and the 403 of AC20, but
// for the save that would have gone through, which is here.
// All of them need a token no environment gives a test: they are tagged @local and run on the api started here, with a
// token signed by the key of that api (support/access-token.ts).
// No driver of these tests is ever visible, since other tests read the drivers of the web at the same time: the browser
// E2E of the Story and AdminDriverIntegrationTest, on a real Postgres, show and hide one (AC15, AC17). The admin has no
// way to delete a driver (AC22), so each test that adds one leaves it hidden, with a made-up name and nothing else.

const PATH = '/api/v1/admin/drivers';
const PHOTOS = '/api/v1/admin/driver-photos';
const PERMISSION = 'fleet:manage';
const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
const EVERY_CONDITION = ['consent', 'photo', 'drivingSince', 'homePlace', 'languages', 'highlight', 'introduction'];

type Text = { highlight: string | null; introduction: string | null };
type Content = {
  firstName: string;
  drivingSince: number | null;
  homePlace: string | null;
  languages: string[];
  isVisible: boolean;
  translations: Record<string, Text>;
};
type AdminDriver = Content & {
  id: string;
  photo: { id: string; key: string } | null;
  consentedOn: string | null;
  missingToShow: string[];
  version: number;
  savedAt: string;
};
type DriverInput = Content & { photoId: string | null; hasConsent: boolean };

const NO_TEXT: Text = { highlight: null, introduction: null };

/** The form of a hidden driver who has only a name. */
const named = (firstName: string): DriverInput => ({
  firstName,
  photoId: null,
  drivingSince: null,
  homePlace: null,
  languages: [],
  hasConsent: false,
  isVisible: false,
  translations: Object.fromEntries(LOCALES.map((locale) => [locale, NO_TEXT])),
});

/** The form of a driver who has every condition but a photo, shown on the web. */
const shownWithoutAPhoto = (firstName: string): DriverInput => ({
  ...named(firstName),
  drivingSince: 2012,
  homePlace: 'hue',
  languages: ['en'],
  hasConsent: true,
  isVisible: true,
  translations: { ...named('').translations, en: { highlight: 'Demo highlight', introduction: 'Demo introduction' } },
});

/** The token of an admin with `permissions`; without the signing key of the local api the test is skipped. */
function tokenWith(permissions: readonly string[]): string {
  const admin = adminAccessToken(permissions);
  test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
  return admin.ok ? admin.token : '';
}

const as = (token: string) => ({ 'X-Access-Token': token });

async function list(request: APIRequestContext, token: string): Promise<AdminDriver[]> {
  const response = await request.get(PATH, { headers: as(token) });
  expect(response.status()).toBe(200);
  return ((await response.json()) as { drivers: AdminDriver[] }).drivers;
}

async function read(request: APIRequestContext, token: string, id: string): Promise<AdminDriver> {
  const response = await request.get(`${PATH}/${id}`, { headers: as(token) });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminDriver;
}

async function add(request: APIRequestContext, token: string, data: DriverInput): Promise<AdminDriver> {
  const response = await request.post(PATH, { headers: as(token), data });
  expect(response.status()).toBe(201);
  const driver = (await response.json()) as AdminDriver;
  expect(response.headers()['location']).toBe(`${PATH}/${driver.id}`);
  return driver;
}

async function save(
  request: APIRequestContext,
  token: string,
  { id, version }: AdminDriver,
  data: DriverInput,
): Promise<AdminDriver> {
  const response = await request.put(`${PATH}/${id}`, { headers: as(token), data: { ...data, version } });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminDriver;
}

async function expectProblem(response: APIResponse, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  const problem = (await response.json()) as { code: string; errors?: { field: string; rejectedValue: unknown }[] };
  expect(problem.code).toBe(code);
  return problem;
}

/** The first driver of the list: Demo An, from the seed of Development. */
async function aSavedDriver(request: APIRequestContext, token: string): Promise<AdminDriver> {
  const [first] = await list(request, token);
  if (!first) throw new Error('The api started here has no driver: its seed adds three');
  return first;
}

/** Today in Vietnam, as YYYY-MM-DD. */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

test(
  'AC14 a new driver goes last, hidden, and the list says what is missing',
  { tag: '@local' },
  async ({ request }) => {
    const token = tokenWith([PERMISSION]);
    const before = await list(request, token);

    const added = await add(request, token, named(' Demo Added '));

    expect(added).toMatchObject({
      firstName: 'Demo Added',
      isVisible: false,
      photo: null,
      consentedOn: null,
      version: 1,
    });
    expect(added.missingToShow).toEqual(EVERY_CONDITION);
    expect(Object.keys(added.translations)).toEqual([...LOCALES]);
    const drivers = await list(request, token);
    expect(drivers.find(({ id }) => id === added.id)).toEqual(added);
    // Another test may add a driver at the same time, so only those there before are sure to stand before this one.
    const upToTheNewOne = drivers
      .slice(
        0,
        drivers.findIndex(({ id }) => id === added.id),
      )
      .map(({ id }) => id);
    expect(upToTheNewOne).toEqual(expect.arrayContaining(before.map(({ id }) => id)));
  },
);

test(
  'AC15 the api writes the date of the consent, keeps it, and drops it with the mark',
  { tag: '@local' },
  async ({ request }) => {
    const token = tokenWith([PERMISSION]);
    const input = named('Demo Consent');
    const added = await add(request, token, input);

    const dated = { ...input, hasConsent: true, consentedOn: '2020-01-01' };
    const before = today();
    const consented = await save(request, token, added, dated);
    expect([before, today()]).toContain(consented.consentedOn);

    const kept = await save(request, token, consented, { ...dated, homePlace: 'hue' });
    expect(kept.consentedOn).toBe(consented.consentedOn);
    expect(kept.missingToShow).toEqual(EVERY_CONDITION.filter((one) => one !== 'consent' && one !== 'homePlace'));

    const without = await save(request, token, kept, input);
    expect(without.consentedOn).toBeNull();
  },
);

test('AC22 a driver can be emptied, and the photo is gone in both sizes', { tag: '@local' }, async ({ request }) => {
  const token = tokenWith([PERMISSION]);
  const upload = await request.post(PHOTOS, {
    headers: as(token),
    multipart: {
      file: {
        name: 'demo.jpg',
        mimeType: 'image/jpeg',
        buffer: readFileSync('apps/api/src/main/resources/db/seed/dev/driver-photos/demo-an.jpg'),
      },
    },
  });
  expect(upload.status()).toBe(201);
  const photo = (await upload.json()) as { id: string; key: string };
  const full = { ...shownWithoutAPhoto('Demo Full'), photoId: photo.id, isVisible: false };
  const added = await add(request, token, full);
  expect(added).toMatchObject({ photo, missingToShow: [] });
  const link = (size: string) => request.get(`${PHOTOS}/${photo.key}-${size}.jpg`, { headers: as(token) });
  expect((await link('small')).status()).toBe(200);

  const emptied = await save(request, token, added, named('Demo cũ'));

  const { firstName, photo: noPhoto, consentedOn, missingToShow, translations } = await read(request, token, added.id);
  expect(firstName).toBe('Demo cũ');
  expect(noPhoto).toBeNull();
  expect(consentedOn).toBeNull();
  expect(translations).toEqual(named('').translations);
  expect(missingToShow).toEqual(EVERY_CONDITION);
  expect(emptied.version).toBe(added.version + 1);
  for (const size of ['small', 'large']) {
    expect((await link(size)).status()).toBe(404);
  }
  await expectProblem(await request.delete(`${PATH}/${added.id}`, { headers: as(token) }), 405, 'METHOD_NOT_SUPPORTED');
});

test.describe('the api refuses a wrong save of a driver', () => {
  const text = (locale: string, one: Partial<Text>): Pick<DriverInput, 'translations'> => ({
    translations: { ...named('').translations, [locale]: { ...NO_TEXT, ...one } },
  });
  const WRONG: { name: string; change: Record<string, unknown>; fields: string[] }[] = [
    { name: 'no name', change: { firstName: ' ' }, fields: ['firstName'] },
    { name: 'a name of 41 characters', change: { firstName: 'a'.repeat(41) }, fields: ['firstName'] },
    { name: 'a digit in the name', change: { firstName: 'Demo 7' }, fields: ['firstName'] },
    { name: 'a start in 1959', change: { drivingSince: 1959 }, fields: ['drivingSince'] },
    { name: 'a start in this year', change: { drivingSince: Number(today().slice(0, 4)) }, fields: ['drivingSince'] },
    {
      name: 'a highlight of 141 characters',
      change: text('vi', { highlight: 'a'.repeat(141) }),
      fields: ['translations.vi.highlight'],
    },
    {
      name: 'an introduction of 601 characters',
      change: text('en', { introduction: 'a'.repeat(601) }),
      fields: ['translations.en.introduction'],
    },
    {
      name: 'a phone number in full-width digits',
      change: text('ja', { introduction: '０９００　０００　０００' }),
      fields: ['translations.ja.introduction'],
    },
    { name: 'a photo nobody uploaded', change: { photoId: randomUUID() }, fields: ['photoId'] },
  ];

  for (const { name, change, fields } of WRONG) {
    test(`AC16 a save with ${name} gets 400 at its field and saves nothing`, { tag: '@local' }, async ({ request }) => {
      const token = tokenWith([PERMISSION]);
      const before = await aSavedDriver(request, token);

      const problem = await expectProblem(
        await request.put(`${PATH}/${before.id}`, {
          headers: as(token),
          data: { ...named('Demo Wrong'), ...change, version: before.version },
        }),
        400,
        'VALIDATION_FAILED',
      );

      expect(problem.errors?.map(({ field }) => field)).toEqual(fields);
      expect(await read(request, token, before.id)).toEqual(before);
    });
  }

  test(
    'AC15 a driver shown without the conditions gets 400 at each of them',
    { tag: '@local' },
    async ({ request }) => {
      const token = tokenWith([PERMISSION]);
      const before = await aSavedDriver(request, token);
      const post = (data: unknown) => request.post(PATH, { headers: as(token), data });

      const bare = await expectProblem(
        await post({ ...named('Demo Bare'), isVisible: true }),
        400,
        'VALIDATION_FAILED',
      );
      expect(bare.errors?.map(({ field }) => field)).toEqual([
        'hasConsent',
        'photoId',
        'drivingSince',
        'homePlace',
        'languages',
        'translations.en.highlight',
        'translations.en.introduction',
      ]);

      const noPhoto = await expectProblem(await post(shownWithoutAPhoto('Demo Bare')), 400, 'VALIDATION_FAILED');
      expect(noPhoto.errors?.map(({ field }) => field)).toEqual(['photoId']);
      const saved = await request.put(`${PATH}/${before.id}`, {
        headers: as(token),
        data: { ...shownWithoutAPhoto('Demo Bare'), version: before.version },
      });
      await expectProblem(saved, 400, 'VALIDATION_FAILED');

      expect(await read(request, token, before.id)).toEqual(before);
      expect((await list(request, token)).map(({ firstName }) => firstName)).not.toContain('Demo Bare');
    },
  );

  test(
    'PCAR-193 a save over a version that is not the saved one gets 409 and saves nothing',
    { tag: '@local' },
    async ({ request }) => {
      const token = tokenWith([PERMISSION]);
      const before = await aSavedDriver(request, token);

      // No save ever gave a driver a negative version.
      await expectProblem(
        await request.put(`${PATH}/${before.id}`, { headers: as(token), data: { ...named('Demo late'), version: -1 } }),
        409,
        'OPTIMISTIC_LOCK_CONFLICT',
      );

      expect(await read(request, token, before.id)).toEqual(before);
    },
  );
});

test(
  'AC20 a right save with a token of another permission gets 403 and saves nothing',
  { tag: '@local' },
  async ({ request }) => {
    const token = tokenWith([PERMISSION]);
    const other = as(tokenWith(['site-settings:manage']));
    const before = await aSavedDriver(request, token);

    await expectProblem(
      await request.put(`${PATH}/${before.id}`, {
        headers: other,
        data: { ...named('Demo Denied'), version: before.version },
      }),
      403,
      'ACCESS_DENIED',
    );
    await expectProblem(await request.post(PATH, { headers: other, data: named('Demo Denied') }), 403, 'ACCESS_DENIED');
    await expectProblem(await request.get(PATH, { headers: other }), 403, 'ACCESS_DENIED');

    expect(await read(request, token, before.id)).toEqual(before);
    expect((await list(request, token)).map(({ firstName }) => firstName)).not.toContain('Demo Denied');
  },
);

test('PCAR-193 an unknown driver gets 404', { tag: '@local' }, async ({ request }) => {
  const token = tokenWith([PERMISSION]);

  await expectProblem(await request.get(`${PATH}/${randomUUID()}`, { headers: as(token) }), 404, 'RESOURCE_NOT_FOUND');
});
