// @vitest-environment node
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { siteDefaults } from '~/config/site-defaults';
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
    });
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
          contactChannels: { whatsapp: '15555550100', wechat: 'ld', phone: 15555550102 },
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
