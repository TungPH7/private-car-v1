import { expect, test, type APIRequestContext } from '@playwright/test';

// Epic PCAR-154, the part of the api (PCAR-187): the drivers and their photos, read without a token as the web does.
// Only Development has drivers from the seed (R__seed_dev_drivers.sql, DevSeedDriverPhotos), found here by their fixed
// ids; Staging and Production have those the owner enters. PublicDriverIntegrationTest covers what no environment lets a
// test do before the admin can edit a driver (PCAR-183): hiding one, and one who no longer agrees.

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;

const id = (number: number) => `01970000-0000-7000-8000-00000000${number}`;
const DEMO_CHI = id(1303);
const DEMO_DRIVERS = [id(1301), id(1302), DEMO_CHI];

type Text = { text: string; locale: string };
type Driver = { id: string; firstName: string; photo: { key: string }; highlight: Text; introduction: Text };

async function read(request: APIRequestContext, locale: string): Promise<{ locale: string; drivers: Driver[] }> {
  const response = await request.get(`/api/v1/drivers?locale=${locale}`);
  expect(response.status()).toBe(200);
  return await response.json();
}

test('AC17 the public list has nothing but the fields of the contract, in the six languages', async ({ request }) => {
  for (const locale of LOCALES) {
    const list = await read(request, locale);

    expect(Object.keys(list).sort()).toEqual(['drivers', 'locale']);
    expect(list.locale).toBe(locale);
    for (const driver of list.drivers) {
      expect(Object.keys(driver).sort()).toEqual([
        'drivingSince',
        'firstName',
        'highlight',
        'homePlace',
        'id',
        'introduction',
        'languages',
        'photo',
      ]);
      expect([locale, 'en']).toContain(driver.highlight.locale);
      expect([locale, 'en']).toContain(driver.introduction.locale);
    }
  }
});

test('AC21 Development shows the three made-up drivers with a photo in both sizes', async ({ request }) => {
  const drivers = (await read(request, 'en')).drivers.filter((driver) => DEMO_DRIVERS.includes(driver.id));
  test.skip(drivers.length === 0, 'No made-up drivers here'); // reason: only Development has the seed

  expect(drivers.map((driver) => driver.id).sort()).toEqual(DEMO_DRIVERS);
  for (const { photo } of drivers) {
    for (const size of ['small', 'large']) {
      const response = await request.get(`/api/v1/driver-photos/${photo.key}-${size}.jpg`);

      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toBe('image/jpeg');
      expect(response.headers()['cache-control']).toBe('private, max-age=3600');
      expect(response.headers()['x-robots-tag']).toContain('noindex');
    }
  }
});

test('AC7 a text with no Korean comes in English, each text on its own', async ({ request }) => {
  const chi = (await read(request, 'ko')).drivers.find((driver) => driver.id === DEMO_CHI);
  test.skip(chi === undefined, 'No made-up drivers here'); // reason: only Development has the seed

  expect(chi?.highlight.locale).toBe('ko');
  expect(chi?.introduction.locale).toBe('en');
});

test('PCAR-187 an unknown language gets 400', async ({ request }) => {
  const response = await request.get('/api/v1/drivers?locale=de');

  expect(response.status()).toBe(400);
  expect(await response.json()).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ field: 'locale' }] });
});
