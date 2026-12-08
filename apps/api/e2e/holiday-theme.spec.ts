import { expect, test, type APIRequestContext } from '@playwright/test';

// AC26, the part of the api: a request to change the holiday theme without the admin's access token gets 401 and the
// theme stays as it was. The 403 of a valid token without holiday-theme:update needs an account that is not an admin,
// which no environment has: HolidayThemeIntegrationTest of the api covers it on a real Postgres.

const SELECTION = '/api/v1/site-settings/holiday-theme';

type HolidayTheme = { code: string; group: string; position: number; active: boolean };

async function themeInUse(request: APIRequestContext): Promise<string> {
  const response = await request.get('/api/v1/holiday-themes');
  expect(response.status()).toBe(200);
  const themes = (await response.json()) as HolidayTheme[];
  const active = themes.filter((theme) => theme.active);
  expect(active).toHaveLength(1);
  return active[0].code;
}

const otherThan = (code: string) => (code === 'christmas' ? 'default' : 'christmas');

test.describe('the api changes the holiday theme only for an admin', () => {
  test('AC26 a change without an access token gets 401 and keeps the theme', async ({ request }) => {
    const before = await themeInUse(request);

    const response = await request.put(SELECTION, { data: { code: otherThan(before) } });

    expect(response.status()).toBe(401);
    expect(response.headers()['content-type']).toContain('application/problem+json');
    expect((await response.json()).code).toBe('UNAUTHENTICATED');
    expect(await themeInUse(request)).toBe(before);
  });

  test('AC26 a change with an invalid access token gets 401 and keeps the theme', async ({ request }) => {
    const before = await themeInUse(request);

    const response = await request.put(SELECTION, {
      data: { code: otherThan(before) },
      headers: { 'X-Access-Token': 'not-a-token' },
    });

    expect(response.status()).toBe(401);
    expect((await response.json()).code).toBe('UNAUTHENTICATED');
    expect(await themeInUse(request)).toBe(before);
  });
});
