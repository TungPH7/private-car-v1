// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { siteDefaults } from '~/config/site-defaults';
import { contactExamples } from '~/testing/contact-examples';
import { server } from '~/testing/msw/server';

// The site settings of the web (AC25, AC30, NFR6 of PCAR-8): read from the api at request time into a tagged cache,
// with the last good value, or the defaults of the web, when the api fails. cacheLife and cacheTag only run inside Next,
// so the test replaces them and reads which lifetime each outcome asked for. The api is the URL of vitest.config.ts.

// One pair of mocks for every fresh copy of the module that loadModule() imports.
const { cacheLife, cacheTag } = vi.hoisted(() => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife, cacheTag }));

const SETTINGS_URL = 'https://api.example.test/api/v1/site-settings';

const apiSettings = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'christmas',
  contactChannels: { whatsapp: '15555550100', line: 'lanterndrivers.test' },
  updatedAt: '2026-12-05T03:42:00Z',
};

/** The QR code of WeChat, with a key of the right format, low in entropy. */
const QR = { key: 'a'.repeat(32), width: 828, height: 1124 };

const CONTACT_INFO = {
  address: '1 Test Street, Hue, Vietnam',
  mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m14!1m12',
  replyHours: { from: '06:00', to: '22:00' },
  email: 'hello@lanterndrivers.test',
};

/** A fresh module each time, so the last good value of one test does not leak into the next. */
async function loadModule() {
  vi.resetModules();
  return import('~/lib/site-settings/get-site-settings');
}

beforeEach(() => {
  cacheLife.mockClear();
  cacheTag.mockClear();
});

describe('fetchSiteSettings', () => {
  test('reads the brand name, the theme and the channels of the api', async () => {
    server.use(http.get(SETTINGS_URL, () => HttpResponse.json(apiSettings)));
    const { fetchSiteSettings } = await loadModule();

    await expect(fetchSiteSettings()).resolves.toEqual({
      brandName: 'Lantern Drivers',
      holidayTheme: 'christmas',
      contactChannels: { whatsapp: '15555550100', line: 'lanterndrivers.test' },
      // Fields an older api does not send: they count as empty (API Contract of PCAR-152).
      wechatQr: null,
      openingMessages: {},
      contactInfo: { address: null, mapEmbedUrl: null, replyHours: null, email: null },
    });
  });

  /** What the web reads of a body of the api. */
  async function read(body: Record<string, unknown>) {
    server.use(http.get(SETTINGS_URL, () => HttpResponse.json({ ...apiSettings, ...body })));
    const { fetchSiteSettings } = await loadModule();
    return fetchSiteSettings();
  }

  test('AC10 reads WeChat with its QR code, the opening messages and the contact details', async () => {
    const added = {
      wechatQr: QR,
      openingMessages: { en: 'Hello {brand}.', ko: '안녕하세요 {brand}.' },
      contactInfo: CONTACT_INFO,
    };

    await expect(
      read({ ...added, contactChannels: { wechat: 'lanterndrivers.test' } }),
    ).resolves.toMatchObject({
      ...added,
      contactChannels: { wechat: 'lanterndrivers.test' },
    });
  });

  test.each([
    ['a QR code with a malformed key', { wechatQr: { ...QR, key: '../evil' } }, 'wechatQr', null],
    ['a QR code with no size', { wechatQr: { key: QR.key } }, 'wechatQr', null],
    [
      'messages that are not a list by language',
      { openingMessages: 'Hello' },
      'openingMessages',
      {},
    ],
    [
      'a message that is blank, too long, not a text or of an unknown language',
      { openingMessages: { en: ' ', vi: 'x'.repeat(301), ko: 7, de: 'Hallo', fr: 'Bonjour' } },
      'openingMessages',
      { fr: 'Bonjour' },
    ],
    [
      'contact details that are not an object',
      { contactInfo: 'Hue' },
      'contactInfo',
      { address: null, mapEmbedUrl: null, replyHours: null, email: null },
    ],
    [
      'contact details with one malformed value, which leaves the others',
      { contactInfo: { ...CONTACT_INFO, address: '  ', replyHours: { from: '6h', to: '22:00' } } },
      'contactInfo',
      { ...CONTACT_INFO, address: null, replyHours: null },
    ],
  ])('AC25 reads %s as empty, and keeps the rest', async (_case, body, field, expected) => {
    const settings = await read(body);

    expect(settings.brandName).toBe('Lantern Drivers');
    expect(settings[field as keyof typeof settings]).toEqual(expected);
  });

  test.each(contactExamples.emails)(
    'takes an email only when it adds nothing to mailto: $value',
    async ({ value, accepted }) => {
      const { contactInfo } = await read({ contactInfo: { ...CONTACT_INFO, email: value } });

      expect(contactInfo.email).toBe(accepted ? value : null);
    },
  );

  test.each(contactExamples.mapEmbedUrls)(
    'takes a map only from the embed link of Google Maps: $value',
    async ({ value, accepted }) => {
      const { contactInfo } = await read({ contactInfo: { ...CONTACT_INFO, mapEmbedUrl: value } });

      expect(contactInfo.mapEmbedUrl).toBe(accepted ? value : null);
    },
  );

  test('refuses an email over 254 characters and an embed link over 2,000', async () => {
    const { contactInfo } = await read({
      contactInfo: {
        ...CONTACT_INFO,
        email: `${'a'.repeat(250)}@b.test`,
        mapEmbedUrl: CONTACT_INFO.mapEmbedUrl + '1'.repeat(2000),
      },
    });

    expect(contactInfo).toMatchObject({ email: null, mapEmbedUrl: null });
  });

  test('renders a theme code with no tokens as default', async () => {
    server.use(
      http.get(SETTINGS_URL, () => HttpResponse.json({ ...apiSettings, holidayTheme: 'tet' })),
    );
    const { fetchSiteSettings } = await loadModule();

    await expect(fetchSiteSettings()).resolves.toMatchObject({ holidayTheme: 'default' });
  });

  test('leaves out an unknown channel and a channel whose value is not a string', async () => {
    server.use(
      http.get(SETTINGS_URL, () =>
        HttpResponse.json({
          ...apiSettings,
          contactChannels: { whatsapp: '15555550100', telegram: 'ld', phone: 15555550102 },
        }),
      ),
    );
    const { fetchSiteSettings } = await loadModule();

    await expect(fetchSiteSettings()).resolves.toMatchObject({
      contactChannels: { whatsapp: '15555550100' },
    });
  });

  test('reads a malformed list of channels as no channel', async () => {
    server.use(
      http.get(SETTINGS_URL, () => HttpResponse.json({ ...apiSettings, contactChannels: 'none' })),
    );
    const { fetchSiteSettings } = await loadModule();

    await expect(fetchSiteSettings()).resolves.toMatchObject({ contactChannels: {} });
  });

  test.each([
    ['no brand name', { ...apiSettings, brandName: undefined }],
    ['an empty brand name', { ...apiSettings, brandName: '  ' }],
    ['a brand name over 60 characters', { ...apiSettings, brandName: 'B'.repeat(61) }],
  ])('rejects a response with %s', async (_case, body) => {
    server.use(http.get(SETTINGS_URL, () => HttpResponse.json(body)));
    const { fetchSiteSettings } = await loadModule();

    await expect(fetchSiteSettings()).rejects.toMatchObject({ kind: 'validation' });
  });

  test('gives up when the api does not answer within the timeout', async () => {
    server.use(
      http.get(SETTINGS_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(apiSettings);
      }),
    );
    const { fetchSiteSettings } = await loadModule();

    await expect(fetchSiteSettings(20)).rejects.toMatchObject({ kind: 'network' });
  });

  test('waits 2 seconds for the api by default', async () => {
    const { SITE_SETTINGS_TIMEOUT_MS } = await loadModule();

    expect(SITE_SETTINGS_TIMEOUT_MS).toBe(2000);
  });
});

describe('getSiteSettings', () => {
  test('returns the settings of the api, tagged brand and holiday-theme, for 15 minutes', async () => {
    server.use(http.get(SETTINGS_URL, () => HttpResponse.json(apiSettings)));
    const { getSiteSettings } = await loadModule();

    await expect(getSiteSettings()).resolves.toMatchObject({ brandName: 'Lantern Drivers' });
    expect(cacheTag).toHaveBeenCalledWith('brand', 'holiday-theme');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith({ revalidate: 900 });
  });

  test('AC25 returns the defaults of the web for 60 seconds when the api has never answered', async () => {
    server.use(http.get(SETTINGS_URL, () => HttpResponse.json({}, { status: 503 })));
    const { getSiteSettings } = await loadModule();

    await expect(getSiteSettings()).resolves.toEqual(siteDefaults);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith({ revalidate: 60, expire: 60 });
  });

  test('AC25 keeps the last good settings for 60 seconds when the api fails later', async () => {
    server.use(http.get(SETTINGS_URL, () => HttpResponse.json(apiSettings)));
    const { getSiteSettings } = await loadModule();
    const good = await getSiteSettings();
    cacheLife.mockClear();

    server.use(http.get(SETTINGS_URL, () => HttpResponse.error()));

    await expect(getSiteSettings()).resolves.toEqual(good);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith({ revalidate: 60, expire: 60 });
  });

  test('AC25 keeps the last good settings when the api answers with a malformed body', async () => {
    server.use(http.get(SETTINGS_URL, () => HttpResponse.json(apiSettings)));
    const { getSiteSettings } = await loadModule();
    const good = await getSiteSettings();

    server.use(http.get(SETTINGS_URL, () => HttpResponse.json({ brandName: '' })));

    await expect(getSiteSettings()).resolves.toEqual(good);
  });
});
