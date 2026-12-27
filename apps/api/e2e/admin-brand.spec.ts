import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminAccessToken } from './support/access-token';

// Epic PCAR-152. AC26 and AC30, the part of PCAR-175: GET and PUT /api/v1/admin/brand. The admin reads the brand; a save
// with a wrong name or email, or with a version that is not the saved one, answers 400 or 409 and saves nothing.
// info-and-contact-access.spec.ts has the 401 and the 403 of AC30, but for the save that would have gone through, which
// is here.
// All of them need a token no environment gives a test: they are tagged @local and run on the api started here, with a
// token signed by the key of that api (support/access-token.ts).
// There is one brand, and e2e/brand.spec.ts at the root saves it across the two apps, maybe at the same time. So no test
// here saves it, and the refused ones look for their own mark in it, not for a brand that stayed the same. The save that
// goes through is in AdminBrandIntegrationTest on a real Postgres, too.

const PATH = '/api/v1/admin/brand';
const PERMISSION = 'site-settings:manage';

/** In every refused body, so that nothing of it may show in the brand afterwards. */
const REFUSED_NAME = 'Refused brand';
const REFUSED_EMAIL = 'refused@lanterndrivers.test';

type AdminBrand = { brandName: string; email: string | null; version: number; savedAt: string | null };

/** The token of an admin with `permissions`; without the signing key of the local api the test is skipped. */
function tokenWith(permissions: readonly string[]): string {
  const admin = adminAccessToken(permissions);
  test.skip(!admin.ok, admin.ok ? '' : admin.reason); // reason: no signing key of the local api
  return admin.ok ? admin.token : '';
}

async function read(request: APIRequestContext): Promise<AdminBrand> {
  const response = await request.get(PATH, { headers: { 'X-Access-Token': tokenWith([PERMISSION]) } });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminBrand;
}

async function expectRefused(
  request: APIRequestContext,
  token: string,
  body: { brandName: string; email: string | null; version: number },
  status: number,
  code: string,
) {
  const response = await request.put(PATH, { headers: { 'X-Access-Token': token }, data: body });
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/problem+json');
  const problem = (await response.json()) as { code: string; errors?: { field: string }[] };
  expect(problem.code).toBe(code);
  expect(JSON.stringify(await read(request)).toLowerCase()).not.toContain('refused');
  return problem;
}

test('AC26 the admin reads the brand name and the email the web shows', { tag: '@local' }, async ({ request }) => {
  const brand = await read(request);

  expect(Object.keys(brand).sort()).toEqual(['brandName', 'email', 'savedAt', 'version']);
  expect(brand.brandName.trim()).not.toBe('');
  expect(brand.brandName.length).toBeLessThanOrEqual(60);
  expect(Number.isInteger(brand.version)).toBe(true);
  expect(brand.savedAt === null).toBe(brand.version === 0);
});

const WRONG = [
  { name: 'a blank name', brandName: '  ', email: REFUSED_EMAIL, fields: ['brandName'] },
  { name: 'a name of 61 characters', brandName: 'refused'.padEnd(61, '!'), email: null, fields: ['brandName'] },
  { name: 'an email without a domain', brandName: REFUSED_NAME, email: 'refused@', fields: ['email'] },
  { name: 'an email with a space', brandName: REFUSED_NAME, email: `re ${REFUSED_EMAIL}`, fields: ['email'] },
  { name: 'an email with ?', brandName: REFUSED_NAME, email: `${REFUSED_EMAIL}?bcc=x@evil.test`, fields: ['email'] },
  { name: 'an email with &', brandName: REFUSED_NAME, email: `${REFUSED_EMAIL}&cc=x`, fields: ['email'] },
  { name: 'an email with %', brandName: REFUSED_NAME, email: 'refused%0A@lanterndrivers.test', fields: ['email'] },
  { name: 'both wrong', brandName: '', email: 'refused', fields: ['brandName', 'email'] },
];

for (const { name, brandName, email, fields } of WRONG) {
  test(`AC26 a save with ${name} gets 400 at its field and saves nothing`, { tag: '@local' }, async ({ request }) => {
    const { version } = await read(request);

    const problem = await expectRefused(
      request,
      tokenWith([PERMISSION]),
      { brandName, email, version },
      400,
      'VALIDATION_FAILED',
    );

    expect(problem.errors?.map(({ field }) => field)).toEqual(fields);
  });
}

test('AC26 a save over a version that is not the saved one gets 409 and saves nothing', { tag: '@local' }, async ({
  request,
}) => {
  // No save ever gave the brand a negative version.
  await expectRefused(
    request,
    tokenWith([PERMISSION]),
    { brandName: REFUSED_NAME, email: REFUSED_EMAIL, version: -1 },
    409,
    'OPTIMISTIC_LOCK_CONFLICT',
  );
});

test('AC30 a right save with a token of another permission gets 403 and saves nothing', { tag: '@local' }, async ({
  request,
}) => {
  const { version } = await read(request);

  await expectRefused(
    request,
    tokenWith(['info-page:manage', 'holiday-theme:update']),
    { brandName: REFUSED_NAME, email: REFUSED_EMAIL, version },
    403,
    'ACCESS_DENIED',
  );
});
