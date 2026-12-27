import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken } from './support/access-token';

// Epic PCAR-152. AC22, AC23, AC30 and AC32, the part of PCAR-173: GET and PUT /api/v1/admin/contact-settings.
// The admin reads the seven channels, those that are off too, and saves the whole form; a save with a wrong field, or
// with a version that is not the saved one, answers 400 or 409 and saves nothing. e2e/info-and-contact-access.spec.ts
// has the 401 and the 403 of AC30, but for the save that would have gone through, which is here.
// All of them need a token no environment gives a test: they are tagged @local and run on the api started here, with a
// token signed by the key of that api (support/access-token.ts).
// site-settings.spec.ts and the tests of the web read the channels of the same api at the same time, so the one save
// that goes through sends back the form it read. A save that turns a channel off or changes a message is in
// AdminContactSettingsIntegrationTest on a real Postgres, and across the two apps in e2e/ at the root.
// There is one form, so the tests of this file run one after the other: a save in between would change the version.
test.describe.configure({ mode: 'default' });

const PATH = '/api/v1/admin/contact-settings';
const PERMISSION = 'site-settings:manage';
const CHANNELS = ['whatsapp', 'zalo', 'messenger', 'kakaotalk', 'line', 'wechat', 'phone'];
const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'];

type Channel = { value: string | null; isEnabled: boolean };
type ContactSettings = {
  channels: Record<string, Channel>;
  wechatQr: { id: string; key: string; width: number; height: number } | null;
  openingMessages: Record<string, string>;
  address: string | null;
  mapEmbedUrl: string | null;
  replyHours: { from: string; to: string } | null;
  version: number;
  savedAt: string | null;
};
type Input = Omit<ContactSettings, 'wechatQr' | 'savedAt'> & { wechatQrImageId: string | null };

/** The values the three apps accept or refuse; Playwright runs from the repository root. */
const EXAMPLES = JSON.parse(readFileSync('e2e/contract/contact-examples.json', 'utf8')) as {
  mapEmbedUrls: { value: string; accepted: boolean }[];
};

/** The token of an admin with `permissions`; without the signing key of the local api the test is skipped. */
function tokenWith(permissions: readonly string[]): string {
  const admin = adminAccessToken(permissions);
  test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
  return admin.ok ? admin.token : '';
}

async function read(request: APIRequestContext, token: string): Promise<ContactSettings> {
  const response = await request.get(PATH, { headers: { 'X-Access-Token': token } });
  expect(response.status()).toBe(200);
  return (await response.json()) as ContactSettings;
}

/** The body that saves `settings` as they are. */
function inputOf({ wechatQr, savedAt: _, ...settings }: ContactSettings): Input {
  return { ...settings, wechatQrImageId: wechatQr?.id ?? null };
}

function save(request: APIRequestContext, token: string, data: Input) {
  return request.put(PATH, { headers: { 'X-Access-Token': token }, data });
}

async function expectProblem(response: Awaited<ReturnType<typeof save>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  const problem = await response.json();
  expect(problem.code).toBe(code);
  return problem as { errors?: { field: string }[] };
}

test('AC22 the admin reads the seven channels, and a save keeps the form sent', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);
  const before = await read(request, token);
  expect(Object.keys(before.channels)).toEqual(CHANNELS);
  expect(Object.keys(before.openingMessages)).toEqual(LOCALES);

  const response = await save(request, token, inputOf(before));

  expect(response.status()).toBe(200);
  const saved = (await response.json()) as ContactSettings;
  expect(saved).toEqual({ ...before, version: before.version + 1, savedAt: expect.any(String) });
  expect(await read(request, token)).toEqual(saved);
  const web = await (await request.get('/api/v1/site-settings')).json();
  expect(web.contactChannels).toEqual(
    Object.fromEntries(
      Object.entries(saved.channels).flatMap(([channel, { value, isEnabled }]) => (isEnabled ? [[channel, value]] : [])),
    ),
  );
  expect(web.openingMessages).toEqual(saved.openingMessages);
});

test.describe('the api refuses a wrong save of the contact settings', () => {
  const channel = (name: string, value: string | null, isEnabled: boolean) => (input: Input) => ({
    channels: { ...input.channels, [name]: { value, isEnabled } },
  });
  const message = (locale: string, text: string) => (input: Input) => ({
    openingMessages: { ...input.openingMessages, [locale]: text },
  });
  const WRONG: { name: string; change: (input: Input) => Partial<Input>; field: string }[] = [
    { name: 'a channel on without a value', change: channel('whatsapp', null, true), field: 'channels.whatsapp.value' },
    { name: 'a number with a plus sign', change: channel('phone', '+15555550100', true), field: 'channels.phone.value' },
    { name: 'a number of 6 digits', change: channel('zalo', '155555', true), field: 'channels.zalo.value' },
    { name: 'a LINE ID with @', change: channel('line', '@lanterndrivers', true), field: 'channels.line.value' },
    {
      name: 'a wrong ID of a channel that is off',
      change: channel('messenger', 'evil.test/phish', false),
      field: 'channels.messenger.value',
    },
    { name: 'a blank message', change: message('ja', ' '), field: 'openingMessages.ja' },
    { name: 'a message of 301 characters', change: message('en', 'a'.repeat(301)), field: 'openingMessages.en' },
    {
      name: 'hours that end when they start',
      change: () => ({ replyHours: { from: '08:00', to: '08:00' } }),
      field: 'replyHours.to',
    },
    {
      name: 'an image that is not there',
      change: () => ({ wechatQrImageId: randomUUID() }),
      field: 'wechatQrImageId',
    },
  ];

  for (const { name, change, field } of WRONG) {
    test(`AC23 a save with ${name} gets 400 at ${field} and saves nothing`, { tag: '@local' }, async ({ request }) => {
      const token = tokenWith([PERMISSION]);
      const before = await read(request, token);
      const input = inputOf(before);

      const problem = await expectProblem(
        await save(request, token, { ...input, address: 'AC23 refused address', ...change(input) }),
        400,
        'VALIDATION_FAILED',
      );

      expect(problem.errors?.map((error) => error.field)).toEqual([field]);
      expect(await read(request, token)).toEqual(before);
    });
  }

  test('AC32 anything but the URL of a Google Maps embed gets 400 and the saved map stays', { tag: '@local' }, async ({
    request,
  }) => {
    const token = tokenWith([PERMISSION]);
    const before = await read(request, token);
    const refused = [
      ...EXAMPLES.mapEmbedUrls.filter(({ accepted }) => !accepted).map(({ value }) => value),
      'http://www.google.com/maps/embed',
      'https://www.google.com.example.test/maps/embed',
      'https://www.google.com/search',
    ];

    for (const mapEmbedUrl of refused) {
      await test.step(`"${mapEmbedUrl}"`, async () => {
        const problem = await expectProblem(
          await save(request, token, { ...inputOf(before), mapEmbedUrl }),
          400,
          'VALIDATION_FAILED',
        );

        expect(problem.errors?.map((error) => error.field)).toEqual(['mapEmbedUrl']);
      });
    }

    expect(await read(request, token)).toEqual(before);
  });

  test('AC23 a save over a version that is not the saved one gets 409 and saves nothing', { tag: '@local' }, async ({
    request,
  }) => {
    const token = tokenWith([PERMISSION]);
    const before = await read(request, token);

    // No save ever gave the form a negative version.
    await expectProblem(
      await save(request, token, { ...inputOf(before), address: 'AC23 refused address', version: -1 }),
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
    );

    expect(await read(request, token)).toEqual(before);
  });
});

test('AC30 a right save with a token of another permission gets 403 and saves nothing', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);
  const other = tokenWith(['info-page:manage']);
  const before = await read(request, token);

  await expectProblem(await save(request, other, inputOf(before)), 403, 'ACCESS_DENIED');

  expect(await read(request, token)).toEqual(before);
});
