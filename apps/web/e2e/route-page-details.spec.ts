import { expect, type Locator, type Page } from '@playwright/test';

import { scanWcag } from './support/axe';
import { collectErrors } from './support/engines';
import { test } from './support/fixtures';

// Epic PCAR-52 (Story PCAR-70). The middle of a route page /{locale}/routes/{slug} (USR-ROUT02.13–.16): what the price
// includes and does not, a ✓ or a ✗ before each line, in the order of the admin, and no column for an empty list
// (AC18); the stops along the way, in the order of the admin, each with its photo or the ld-photo placeholder, its number,
// its name and its short text, or its number and its name only (AC19, as Epic PCAR-140 redrew it); the airport pickup in three steps when the route starts at an
// airport with its pickup text (AC23, as Epic PCAR-140 redrew it); all of it in the HTML of the server, read with no JS (AC31). The car of the
// stops drives by CSS only, and stays still when the device reduces motion (NFR6, NFR23).
//
// The tests run on the seed of the dev profile (PCAR-61), so they are tagged @local: an api with that data runs only on
// the apps this machine starts.

/** What the price of each route of the seed includes and does not, in English. */
const INCLUDED = ['Fuel and driver', 'Tolls and parking fees', 'Bottled water'];
const EXCLUDED = ['Entrance tickets', 'Meals'];

/** The stops of Huế → Hội An of the seed, in order, with their short texts; the Marble Mountains have none. */
const LANG_CO_TEXT =
  'A quiet lagoon village by a long white-sand beach, where you can stretch your legs and watch the fishing boats.';
const HAI_VAN_TEXT =
  'The mountain pass between Hue and Da Nang, with wide views over the sea; we stop at the top for photos.';

/** The pickup text of Da Nang Airport in English, in the seed. */
const PICKUP = [
  'Your driver waits at the arrivals exit of the terminal, holding a sign with your name.',
  'We wait free of charge for up to 60 minutes after your flight lands.',
  'We follow your flight number, so if your flight is late we wait for it at no extra cost.',
];

/** The section of the page named by a heading of the second level. */
function section(page: Page, name: string): Locator {
  return page.getByRole('region', { name, exact: true });
}

/** The car on the rail of the stops, the box that moves. */
function carOf(page: Page): Locator {
  return section(page, 'Stops along the way').locator('[data-icon="car"]').locator('..');
}

/** The lines of the list right under a heading of the third level, each with the name of its mark. */
async function marked(block: Locator, title: string): Promise<string[]> {
  return block
    .getByRole('heading', { level: 3, name: title, exact: true })
    .locator('xpath=following-sibling::ul[1]/li')
    .evaluateAll((items) =>
      items.map(
        (item) => `${item.querySelector('svg')?.dataset.icon ?? '-'} ${item.textContent ?? ''}`,
      ),
    );
}

test.describe('the middle of a route page on the seed @local', () => {
  test('AC18 shows what is included with a ✓ and what is not with a ✗, in the order of the admin', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto('/en/routes/hue-to-hoi-an');

    const block = section(page, "What's included");
    await expect(block.getByRole('heading', { level: 2 })).toHaveText("What's included");
    expect(await marked(block, 'Included')).toEqual(INCLUDED.map((line) => `check ${line}`));
    expect(await marked(block, 'Not included')).toEqual(EXCLUDED.map((line) => `x ${line}`));
    expect(errors).toEqual([]);
  });

  test('AC18 a route with nothing "Not included" shows the included column alone', async ({
    page,
  }) => {
    await page.goto('/en/routes/da-nang-to-hue');

    const block = section(page, "What's included");
    expect(await marked(block, 'Included')).toEqual(INCLUDED.map((line) => `check ${line}`));
    await expect(block.getByRole('heading', { name: 'Not included' })).toHaveCount(0);
  });

  test('AC18 writes the titles and the lines in the language of the page', async ({ page }) => {
    await page.goto('/vi/routes/hue-di-hoi-an');

    const block = section(page, 'Giá đã gồm gì');
    expect(await marked(block, 'Đã gồm')).toEqual([
      'check Xăng và tài xế',
      'check Phí cầu đường và đỗ xe',
      'check Nước uống đóng chai',
    ]);
    expect(await marked(block, 'Chưa gồm')).toEqual(['x Vé tham quan', 'x Bữa ăn']);
  });

  test('AC19 goes from Hue through the stops of the admin, in order, to Hoi An', async ({
    page,
  }) => {
    await page.goto('/en/routes/hue-to-hoi-an');

    const block = section(page, 'Stops along the way');
    const marks = block.locator('ol > li');
    await expect(marks).toHaveCount(5);
    await expect(marks.first()).toHaveText('Hue Start');
    await expect(marks.last()).toHaveText('Hoi An Arrive');
    await expect(block.getByRole('heading', { level: 3 })).toHaveText([
      'Lang Co',
      'Hai Van Pass',
      'Marble Mountains',
    ]);
  });

  test('AC19 each stop has its photo and its short text; the Marble Mountains, with neither, the placeholder, the number and the name only', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto('/en/routes/hue-to-hoi-an');

    const block = section(page, 'Stops along the way');
    const [langCo, haiVan, marble] = [1, 2, 3].map((index) => block.locator('ol > li').nth(index));
    await expect(langCo!).toHaveText(`Stop 1 of 3Lang Co${LANG_CO_TEXT}`);
    await expect(haiVan!).toHaveText(`Stop 2 of 3Hai Van Pass${HAI_VAN_TEXT}`);
    for (const stop of [langCo!, haiVan!]) {
      const photo = stop.locator('img');
      await photo.scrollIntoViewIfNeeded();
      await expect(photo).toHaveAttribute('alt', '');
      await expect(photo).toHaveAttribute('loading', 'lazy');
      await expect
        .poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
    }
    await expect(marble!).toHaveText('Stop 3 of 3Marble Mountains');
    await expect(marble!.locator('img')).toHaveCount(0);
    const placeholder = marble!.locator('[aria-hidden="true"]');
    await expect(placeholder).toHaveCount(1);
    expect(
      await placeholder.evaluate((element) => getComputedStyle(element).backgroundImage),
    ).toContain('gradient');
    expect(errors).toEqual([]);
  });

  test('AC19 a route with no stop has no such section', async ({ page }) => {
    await page.goto('/en/routes/da-nang-to-hoi-an');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Stops along the way' })).toHaveCount(0);
  });

  test('AC23 a route from Da Nang Airport has the pickup in three steps, in order, with the text of the admin', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto('/en/routes/da-nang-airport-to-hoi-an');

    const block = section(page, 'Pickup at Da Nang Airport');
    const steps = block.locator('ol > li');
    await expect(steps).toHaveCount(3);
    await expect(block.getByRole('heading', { level: 3 })).toHaveText([
      'Where your driver waits',
      'How long we wait',
      'If your flight is late',
    ]);
    await expect(steps).toHaveText([
      `1Where your driver waits${PICKUP[0]}`,
      `2How long we wait${PICKUP[1]}`,
      `3If your flight is late${PICKUP[2]}`,
    ]);
    expect(errors).toEqual([]);
  });

  test('AC23 a route that does not start at an airport has no pickup section', async ({ page }) => {
    await page.goto('/en/routes/da-nang-to-hoi-an');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Pickup at/ })).toHaveCount(0);
  });

  test('AC31 what the price includes, the stops and the airport pickup are in the HTML of the server', async ({
    request,
  }) => {
    const hue = await (await request.get('/en/routes/hue-to-hoi-an')).text();
    for (const text of [
      ...INCLUDED,
      ...EXCLUDED,
      'Stops along the way',
      'Lang Co',
      LANG_CO_TEXT.split(';')[0]!,
      'Hai Van Pass',
      'Marble Mountains',
    ]) {
      expect(hue, text).toContain(text);
    }

    const airport = await (await request.get('/en/routes/da-nang-airport-to-hoi-an')).text();
    for (const text of ['Pickup at Da Nang Airport', ...PICKUP]) {
      expect(airport, text).toContain(text);
    }
  });

  // How far the car and the photos move is in route-journey.spec.ts, on the production build.
  test('NFR6 NFR23 the car of the stops drives with the scroll', async ({ page }) => {
    await page.goto('/en/routes/hue-to-hoi-an');

    const car = carOf(page);
    await expect(car).toHaveAttribute('aria-hidden', 'true');
    const animations = await car.evaluate((element) =>
      element.getAnimations().map(({ timeline }) => timeline?.constructor.name),
    );
    expect(animations).toEqual(['ViewTimeline']);
  });

  test('NFR6 NFR23 on a device that reduces motion, the car of the stops stays still at the start', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/routes/hue-to-hoi-an');

    const style = await carOf(page).evaluate((element) => {
      const computed = getComputedStyle(element);
      return { name: computed.animationName, transform: computed.transform };
    });
    expect(style).toEqual({ name: 'none', transform: 'none' });
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`in the ${colorScheme} mode`, () => {
      test.use({ colorScheme });

      test(`AC34 axe finds no WCAG A or AA violation in the three blocks, ${colorScheme}`, async ({
        page,
      }) => {
        await page.goto('/en/routes/da-nang-airport-to-hoi-an');
        await expect(section(page, 'Pickup at Da Nang Airport')).toBeVisible();
        const airport = await scanWcag(page);

        await page.goto('/en/routes/hue-to-hoi-an');
        await expect(section(page, 'Stops along the way')).toBeVisible();
        const hue = await scanWcag(page);

        expect([...airport.violations, ...hue.violations]).toEqual([]);
      });
    });
  }
});
