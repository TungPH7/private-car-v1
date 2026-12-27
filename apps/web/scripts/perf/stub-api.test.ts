// @vitest-environment node
import { http, passthrough } from 'msw';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

import { locales } from '~/config/i18n';
import { routeDetailResponseSchema, routeListResponseSchema } from '~/lib/routes/route-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { contactChannels, siteSettingsSchema } from '~/lib/site-settings/site-settings-schema';
import { server } from '~/testing/msw/server';

import { MEASURED_ROUTE_SLUG } from './measured-pages.cjs';
import { startStubApi, type StubApi } from './stub-api.mjs';

// The stub api of the perf server answers `GET /api/v1/site-settings` as the API Contract of PCAR-8 says, with all 7
// channels, so the page measured has every button a real one has. It runs on a free port here, and MSW lets the requests
// to it through to the network.

describe('the stub api of the perf server', () => {
  let api: StubApi;

  beforeAll(async () => {
    api = await startStubApi(0);
  });

  beforeEach(() => {
    server.use(http.all(`${api.url}/*`, () => passthrough()));
  });

  afterAll(async () => {
    await api.close();
  });

  test('answers the site settings with no-cache, as the api does', async () => {
    const response = await fetch(`${api.url}/api/v1/site-settings`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('cache-control')).toBe('no-cache');
  });

  test('gives a body the web accepts, with every contact channel', async () => {
    const response = await fetch(`${api.url}/api/v1/site-settings`);
    const settings = siteSettingsSchema.parse(await response.json());

    expect(settings.brandName).toBe('Lantern Drivers');
    expect(settings.holidayTheme).toBe('default');
    expect(Object.keys(settings.contactChannels).sort()).toEqual([...contactChannels].sort());
  });

  test('gives a valid link for each of the 7 channels', async () => {
    const response = await fetch(`${api.url}/api/v1/site-settings`);
    const settings = siteSettingsSchema.parse(await response.json());

    expect(buildContactLinks(settings.contactChannels)).toHaveLength(contactChannels.length);
  });

  test('AC29 gives everything the Contact page shows, with the QR code served as a JPEG', async () => {
    const response = await fetch(`${api.url}/api/v1/site-settings`);
    const settings = siteSettingsSchema.parse(await response.json());
    const code = await fetch(`${api.url}/api/v1/media/${settings.wechatQr?.key ?? ''}.jpg`);
    await code.arrayBuffer();

    expect(Object.values(settings.contactInfo)).not.toContain(null);
    expect(Object.keys(settings.openingMessages).sort()).toEqual([...locales].sort());
    expect(code.status).toBe(200);
    expect(code.headers.get('content-type')).toBe('image/jpeg');
  });

  test('AC32 answers the list of routes over HTTP in a shape the web accepts', async () => {
    const response = await fetch(`${api.url}/api/v1/routes?locale=en`);
    const list = routeListResponseSchema.parse(await response.json());

    expect(response.status).toBe(200);
    expect(list.routes.map((route) => route.slug)).toContain(MEASURED_ROUTE_SLUG);
  });

  test('AC32 answers the measured route over HTTP, with its cover served as a JPEG', async () => {
    const response = await fetch(`${api.url}/api/v1/routes/${MEASURED_ROUTE_SLUG}?locale=en`);
    const { route } = routeDetailResponseSchema.parse(await response.json());
    const cover = await fetch(`${api.url}/api/v1/media/${route.coverImage?.key ?? ''}.jpg`);
    const bytes = new Uint8Array(await cover.arrayBuffer());

    expect(cover.status).toBe(200);
    expect(cover.headers.get('content-type')).toBe('image/jpeg');
    expect(cover.headers.get('content-length')).toBe(String(bytes.length));
  });

  test('answers 404 to any other path', async () => {
    const response = await fetch(`${api.url}/api/v1/holiday-themes`);

    expect(response.status).toBe(404);
  });
});
