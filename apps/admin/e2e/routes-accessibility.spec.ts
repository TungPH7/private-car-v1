import { expect, type Page, test } from '@playwright/test';

import { scanWcag } from './support/axe';
import { signIn } from './support/sign-in';

// Epic PCAR-52 (Story PCAR-95, AC34; NFR24): axe finds no violation on the new pages of the admin, in the light and the
// dark mode, at 1440 px and at 390 px: Routes (ADM-ROUT01), the form of a route, new and of a route of the seed
// (ADM-ROUT02), Places (ADM-ROUT03), the form of a place, new and of a place of the seed (ADM-ROUT04), and Exchange rate
// (ADM-SET02). The pages are only read: nothing is saved. The admin speaks Vietnamese here, as its owner does.

const LANGUAGE_KEY = 'tungph7.i18n.lang'; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

/** The ids of the seed of the dev profile (PCAR-61): the route Hue → Hoi An and the place Hue. */
const SEED_ROUTE_ID = '01970000-0000-7000-8000-000000000203';
const SEED_PLACE_ID = '01970000-0000-7000-8000-000000000103';

/** Each new page of the admin, and the H1 it shows once its data has loaded. */
const PAGES = [
  { path: '/routes', h1: 'Tuyến xe' },
  { path: '/routes/new', h1: 'Thêm tuyến' },
  { path: `/routes/${SEED_ROUTE_ID}`, h1: /Huế/ },
  { path: '/places', h1: 'Địa điểm' },
  { path: '/places/new', h1: 'Thêm địa điểm' },
  { path: `/places/${SEED_PLACE_ID}`, h1: /Huế/ },
  { path: '/settings/exchange-rate', h1: 'Tỷ giá' },
] as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
});

/** Opens a page of the admin once signed in, and waits for its H1 and for the end of its loading. */
async function openPage(page: Page, path: string, h1: string | RegExp): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

for (const mode of ['light', 'dark'] as const) {
  test(`AC34 axe finds no violation on the new pages of the admin, ${mode}, at 1440 px and 390 px @local`, async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: mode });
    await page.setViewportSize(DESKTOP);
    await signIn(page, baseURL);
    await expect(page.locator('html')).toHaveAttribute('data-mode', mode);

    for (const viewport of [DESKTOP, PHONE]) {
      await page.setViewportSize(viewport);
      for (const { path, h1 } of PAGES) {
        await test.step(`${path} at ${viewport.width} px`, async () => {
          await openPage(page, path, h1);
          const { violations } = await scanWcag(page);
          const found = violations.map((violation) => ({
            rule: violation.id,
            targets: violation.nodes.map((node) => node.target.join(' ')),
          }));
          expect(found, `${path} at ${viewport.width} px, ${mode}`).toEqual([]);
        });
      }
    }
  });
}
