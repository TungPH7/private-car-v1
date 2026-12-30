import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken } from './support/access-token';

// Epic PCAR-154. AC12, AC13 and AC20, the part of PCAR-191: GET and PUT /api/v1/admin/vehicle-types. The admin reads the
// two vehicle types and saves one, and the web reads the change; a save with a wrong field, or with a version that is
// not the saved one, answers 400 or 409 and saves nothing. e2e/fleet-access.spec.ts has the 401 and the 403 of AC20, but
// for the save that would have gone through, which is here.
// All of them need a token no environment gives a test: they are tagged @local and run on the api started here, with a
// token signed by the key of that api (support/access-token.ts).
// The tests run at the same time: the one save that goes through changes seat-4, and gives its content back; the others
// ask for seat-7. A save with a new image is in AdminVehicleTypeIntegrationTest, on a real Postgres.

const PATH = '/api/v1/admin/vehicle-types';
const PERMISSION = 'fleet:manage';
const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
const AMENITIES = ['air-conditioning', 'bottled-water', 'phone-charger', 'wifi', 'child-seat'] as const;

type Models = Record<string, string | null>;
type AdminVehicleType = {
  code: string;
  seats: number;
  passengers: number;
  image: { id: string } | null;
  models: Models;
  largeSuitcases: number | null;
  smallBags: number | null;
  amenities: string[];
  version: number;
  savedAt: string | null;
};

/** The token of an admin with `permissions`; without the signing key of the local api the test is skipped. */
function tokenWith(permissions: readonly string[]): string {
  const admin = adminAccessToken(permissions);
  test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
  return admin.ok ? admin.token : '';
}

async function read(request: APIRequestContext, code: string, token: string): Promise<AdminVehicleType> {
  const response = await request.get(`${PATH}/${code}`, { headers: { 'X-Access-Token': token } });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminVehicleType;
}

function save(request: APIRequestContext, code: string, token: string, data: unknown) {
  return request.put(`${PATH}/${code}`, { headers: { 'X-Access-Token': token }, data });
}

/** A save the api accepts, on top of what `type` holds. */
function rightSave(type: AdminVehicleType) {
  return {
    imageId: type.image?.id ?? null,
    models: { ...type.models, en: type.models['en'] ?? 'Demo car or similar' } as Models,
    largeSuitcases: type.largeSuitcases ?? 2,
    smallBags: type.smallBags ?? 2,
    amenities: type.amenities,
    version: type.version,
  };
}

async function expectProblem(response: Awaited<ReturnType<typeof save>>, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  const problem = await response.json();
  expect(problem.code).toBe(code);
  return problem as { errors?: { field: string }[] };
}

test('AC12 the admin reads the two vehicle types with their languages', { tag: '@local' }, async ({ request }) => {
  const token = tokenWith([PERMISSION]);

  const response = await request.get(PATH, { headers: { 'X-Access-Token': token } });

  expect(response.status()).toBe(200);
  const { vehicleTypes } = (await response.json()) as { vehicleTypes: AdminVehicleType[] };
  expect(vehicleTypes.map(({ code, seats, passengers }) => ({ code, seats, passengers }))).toEqual([
    { code: 'seat-4', seats: 4, passengers: 3 },
    { code: 'seat-7', seats: 7, passengers: 6 },
  ]);
  for (const { code, models } of vehicleTypes) {
    expect(Object.keys(models), code).toEqual([...LOCALES]);
  }
});

test('AC12 a save of the French model, the bags and an amenity gives them to the web', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);
  const before = await read(request, 'seat-4', token);
  const amenities = AMENITIES.filter((one) => before.amenities.includes(one) !== (one === 'wifi'));

  const response = await save(request, 'seat-4', token, {
    ...rightSave(before),
    models: { ...rightSave(before).models, fr: 'AC12 modèle' },
    largeSuitcases: 7,
    smallBags: 0,
    amenities: [...amenities].reverse(),
  });

  expect(response.status()).toBe(200);
  const saved = (await response.json()) as AdminVehicleType;
  try {
    expect(saved).toMatchObject({ largeSuitcases: 7, smallBags: 0, amenities, version: before.version + 1 });
    expect(Number.isNaN(Date.parse(saved.savedAt ?? ''))).toBe(false);
    const web = await request.get('/api/v1/vehicle-types?locale=fr');
    expect(web.status()).toBe(200);
    expect((await web.json()).vehicleTypes[0]).toMatchObject({
      code: 'seat-4',
      model: { text: 'AC12 modèle', locale: 'fr' },
      largeSuitcases: 7,
      smallBags: 0,
      amenities,
    });
  } finally {
    const back = await save(request, 'seat-4', token, { ...rightSave(before), version: saved.version });
    expect(back.status()).toBe(200);
  }
});

test.describe('the api refuses a wrong save of a vehicle type', () => {
  const WRONG: { name: string; change: Record<string, unknown>; model?: Models; fields: string[] }[] = [
    { name: 'no English model', change: {}, model: { en: ' ' }, fields: ['models.en'] },
    { name: 'an English model of 121 characters', change: {}, model: { en: 'a'.repeat(121) }, fields: ['models.en'] },
    { name: 'a French model of 121 characters', change: {}, model: { fr: 'a'.repeat(121) }, fields: ['models.fr'] },
    { name: '10 large suitcases', change: { largeSuitcases: 10 }, fields: ['largeSuitcases'] },
    { name: '-1 small bags', change: { smallBags: -1 }, fields: ['smallBags'] },
    { name: '1.5 small bags', change: { smallBags: 1.5 }, fields: ['smallBags'] },
    { name: 'an unknown amenity', change: { amenities: ['sauna'] }, fields: ['amenities'] },
    { name: 'an image nobody uploaded', change: { imageId: randomUUID() }, fields: ['imageId'] },
    {
      name: 'a wrong value in every field',
      change: { largeSuitcases: null, smallBags: 10, amenities: ['wifi', 'wifi'], imageId: randomUUID() },
      model: { en: null },
      fields: ['models.en', 'largeSuitcases', 'smallBags', 'amenities', 'imageId'],
    },
  ];

  for (const { name, change, model, fields } of WRONG) {
    test(`AC13 a save with ${name} gets 400 at its field and saves nothing`, { tag: '@local' }, async ({ request }) => {
      const token = tokenWith([PERMISSION]);
      const before = await read(request, 'seat-7', token);
      const right = rightSave(before);

      const problem = await expectProblem(
        await save(request, 'seat-7', token, { ...right, ...change, models: { ...right.models, ...model } }),
        400,
        'VALIDATION_FAILED',
      );

      expect(problem.errors?.map(({ field }) => field)).toEqual(fields);
      expect(await read(request, 'seat-7', token)).toEqual(before);
    });
  }

  test('PCAR-191 a save over a version that is not the saved one gets 409 and saves nothing', { tag: '@local' }, async ({
    request,
  }) => {
    const token = tokenWith([PERMISSION]);
    const before = await read(request, 'seat-7', token);

    // No save ever gave a vehicle type a negative version.
    await expectProblem(
      await save(request, 'seat-7', token, { ...rightSave(before), version: -1 }),
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
    );

    expect(await read(request, 'seat-7', token)).toEqual(before);
  });
});

test('AC20 a right save with a token of another permission gets 403 and saves nothing', { tag: '@local' }, async ({
  request,
}) => {
  const token = tokenWith([PERMISSION]);
  const other = tokenWith(['site-settings:manage']);
  const before = await read(request, 'seat-7', token);

  await expectProblem(await save(request, 'seat-7', other, rightSave(before)), 403, 'ACCESS_DENIED');

  expect(await read(request, 'seat-7', token)).toEqual(before);
});

test('PCAR-191 an unknown vehicle type gets 404', { tag: '@local' }, async ({ request }) => {
  const token = tokenWith([PERMISSION]);

  const response = await request.get(`${PATH}/seat-9`, { headers: { 'X-Access-Token': token } });

  expect(response.status()).toBe(404);
  expect((await response.json()).code).toBe('RESOURCE_NOT_FOUND');
});
