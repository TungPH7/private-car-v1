import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { collectErrors } from './support/engines';
import { test } from './support/fixtures';

// Epic PCAR-52 (Story PCAR-71). The end of a route page /{locale}/routes/{slug} (USR-ROUT02.17–.19, .21): the link to
// the way back when that route shows in the language of the page, at most 3 other routes from the same origin, each
// named by an H3, and the call to action with the chat buttons (AC20); on a phone of 390 px, the contact bar fixed at
// the bottom of the screen, always in view, never over the end of the page (AC21). A click on a chat button of the call
// to action or of the bar opens the channel at once and sends generate_lead with route_cta or route_contact_bar, the
// channel and nothing else (AC21, AC36 of PCAR-8).
//
// The tests run on the seed of the dev profile (PCAR-61), with its six contact channels, so they are tagged @local: an
// api with that data runs only on the apps this machine starts. Of its visible routes, Da Nang → Hoi An and
// Hoi An → Da Nang go both ways in every language; Hoi An → Hue has no Vietnamese page, and Hue → Da Nang is hidden, so
// Hue → Hoi An has the way back in English only, and no other route from Hue. Nothing goes to Google or to a chat app:
// support/google.ts answers Google here, and stubChats below the chat apps.

/** A phone of 390 px, as in AC21. */
const PHONE = { width: 390, height: 844 };

/** The six channels of the seed, in the order of the design. */
const CHANNELS = ['WhatsApp', 'KakaoTalk', 'LINE', 'Zalo', 'Messenger', 'Call'];

/** The hosts of the chat apps of the contact channels (plan of PCAR-8, "Kênh liên hệ"). */
const CHAT_HOSTS = new Set(['wa.me', 'zalo.me', 'm.me', 'pf.kakao.com', 'line.me']);

/** Answers the pages of the chat apps here, so a click on a channel opens no page of theirs. */
async function stubChats(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => CHAT_HOSTS.has(url.hostname),
    (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Chat</title>' }),
  );
}

/** The link to the way back: the card with the eyebrow "Return trip" (USR-ROUT02.17). */
function returnTrip(page: Page, eyebrow = 'Return trip'): Locator {
  return page
    .getByRole('main')
    .locator('div')
    .filter({ has: page.getByText(eyebrow, { exact: true }) })
    .last()
    .getByRole('link');
}

/** The contact bar at the bottom of the page (USR-ROUT02.21). */
function contactBar(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Contact', exact: true });
}

/** Opens a page and waits for hydration, when the theme switch of the footer presses the choice saved. */
async function openHydrated(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1);
}

/** The parameters of each generate_lead in the data layer, in order. */
function leadsOf(page: Page): Promise<unknown[]> {
  return page.evaluate(() => {
    const dataLayer = (window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? [];
    return Array.from(dataLayer, (entry) => Array.from(entry))
      .filter(([command, name]) => command === 'event' && name === 'generate_lead')
      .map(([, , params]) => params);
  });
}

/** Records, for each click from now on, whether the web held the link back. */
async function recordClicks(page: Page): Promise<void> {
  await page.evaluate(() => {
    const record = window as unknown as { clicksPrevented: boolean[] };
    record.clicksPrevented = [];
    window.addEventListener('click', (event) =>
      record.clicksPrevented.push(event.defaultPrevented),
    );
  });
}

function clicksPreventedOf(page: Page): Promise<boolean[]> {
  return page.evaluate(() => (window as unknown as { clicksPrevented: boolean[] }).clicksPrevented);
}

/** Clicks a link of a chat app and checks that its page opens in a new tab at once. */
async function clickChat(page: Page, link: Locator): Promise<void> {
  const href = await link.getAttribute('href');
  const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()]);
  expect(popup.url()).toBe(href);
  await popup.close();
}

/** Whether the whole of an element lies on the screen now. */
async function onScreen(locator: Locator, height: number): Promise<boolean> {
  const box = await locator.boundingBox();
  return box !== null && box.y >= 0 && box.y + box.height <= height;
}

test.describe('the end of a route page on the seed @local', () => {
  test('AC20 Da Nang → Hoi An ends with the way back, the other route from Da Nang, then the call to action', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto('/en/routes/da-nang-to-hoi-an');

    const back = returnTrip(page);
    await expect(back).toHaveText('Hoi An to Da Nang private car');
    await expect(back).toHaveAttribute('href', '/en/routes/hoi-an-to-da-nang');

    const more = page.getByRole('region', { name: 'More routes from Da Nang', exact: true });
    await expect(more.getByRole('heading', { level: 2 })).toHaveText('More routes from Da Nang');
    await expect(more.getByRole('heading', { level: 3 })).toHaveText(['Da Nang → Hue']);
    await expect(more.getByRole('link')).toHaveAttribute('href', '/en/routes/da-nang-to-hue');

    const cta = page.getByRole('region', { name: 'Ready to book? Message us.', exact: true });
    await expect(cta.getByText('Tell us the date and the number of passengers.')).toBeVisible();
    await expect(cta.getByRole('link')).toHaveText(CHANNELS);

    // In this order, after the stops, at the end of the main content.
    const ends = await Promise.all(
      [back, more, cta].map((part) =>
        part.evaluate((element) => element.getBoundingClientRect().top),
      ),
    );
    expect(ends).toEqual([...ends].sort((a, b) => a - b));
    expect(errors).toEqual([]);
  });

  test('AC20 the end of the page is in the HTML of the server', async ({ request }) => {
    const response = await request.get('/en/routes/da-nang-to-hoi-an');
    const html = await response.text();

    expect(response.status()).toBe(200);
    for (const text of [
      'Return trip',
      'Hoi An to Da Nang private car',
      'More routes from Da Nang',
      'Ready to book? Message us.',
    ]) {
      expect(html).toContain(text);
    }
  });

  test('AC20 a route from Da Nang Airport has the transfer to Da Nang as another route, and no way back', async ({
    page,
  }) => {
    await page.goto('/en/routes/da-nang-airport-to-hoi-an');

    const more = page.getByRole('region', {
      name: 'More routes from Da Nang Airport',
      exact: true,
    });
    await expect(more.getByRole('heading', { level: 3 })).toHaveText(['Da Nang Airport → Da Nang']);
    await expect(page.getByText('Return trip', { exact: true })).toHaveCount(0);
  });

  test('AC20 has the way back only in a language where it shows: Hoi An → Hue in English, not in Vietnamese', async ({
    page,
  }) => {
    await page.goto('/en/routes/hue-to-hoi-an');
    await expect(returnTrip(page)).toHaveText('Hoi An to Hue private car');
    await expect(returnTrip(page)).toHaveAttribute('href', '/en/routes/hoi-an-to-hue');

    await page.goto('/vi/routes/hue-di-hoi-an');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Xe riêng Huế đi Hội An');
    await expect(page.getByText('Chiều ngược lại', { exact: true })).toHaveCount(0);
  });

  test('AC20 has no section of other routes when no other visible route starts at the origin, and the call to action in the language of the page', async ({
    page,
  }) => {
    // A phone, where the contact bar shows, named in the language of the page too.
    await page.setViewportSize(PHONE);
    await page.goto('/vi/routes/hue-di-hoi-an');

    await expect(page.getByRole('heading', { name: /^Các tuyến khác từ/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 3, name: /→/ })).toHaveCount(0);
    const cta = page.getByRole('region', {
      name: 'Sẵn sàng đặt xe? Nhắn cho chúng tôi.',
      exact: true,
    });
    await expect(cta.getByText('Cho chúng tôi biết ngày đi và số khách.')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Liên hệ', exact: true })).toHaveCount(1);
  });

  test('AC21 at 390 px the contact bar stays at the bottom of the screen while the page scrolls, with every channel', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    const errors = collectErrors(page);
    await page.goto('/en/routes/hue-to-hoi-an');

    const bar = contactBar(page);
    await expect(bar.getByRole('link')).toHaveText(CHANNELS);
    const maxScroll = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    expect(maxScroll).toBeGreaterThan(PHONE.height);
    for (const y of [0, Math.round(maxScroll / 2), maxScroll]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      const box = await bar.boundingBox();
      expect(box, `scrolled to ${y}`).not.toBeNull();
      expect(Math.round(box!.y + box!.height), `scrolled to ${y}`).toBe(PHONE.height);
      expect(await onScreen(bar.getByRole('link', { name: 'WhatsApp' }), PHONE.height)).toBe(true);
    }
    expect(errors).toEqual([]);
  });

  test('AC21 at 390 px the contact bar is solid, with no blur, and only its row of buttons fades at its end', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en/routes/hue-to-hoi-an');

    const bar = await contactBar(page).evaluate((element) => {
      const style = getComputedStyle(element);
      const row = getComputedStyle(element.firstElementChild!);
      return {
        background: style.backgroundColor,
        backdrop: style.backdropFilter,
        mask: style.maskImage,
        rowMask: row.maskImage,
      };
    });
    // An opaque colour: rgb(), or rgba() with an alpha of 1.
    expect(bar.background).toMatch(/^rgb\(|^rgba\(.*,\s*1\)$/);
    expect(bar.backdrop).toBe('none');
    expect(bar.mask).toBe('none');
    expect(bar.rowMask).toContain('linear-gradient');
  });

  test('AC21 at 390 px the contact bar covers nothing at the end of the page', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en/routes/hue-to-hoi-an');

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const barTop = (await contactBar(page).boundingBox())!.y;
    // The lowest box with text or a control of the footer, the end of the page.
    const lowest = await page
      .getByRole('contentinfo')
      .locator('a, button, p, li, span, h2, h3')
      .evaluateAll((elements) =>
        Math.max(
          ...elements
            .filter((element) => element.getClientRects().length > 0)
            .map((element) => element.getBoundingClientRect().bottom),
        ),
      );
    expect(lowest).toBeLessThanOrEqual(barTop);
  });

  test('AC21 from 900 px there is no contact bar: the chat buttons stand beside the prices', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en/routes/hue-to-hoi-an');

    await expect(contactBar(page)).toBeHidden();
  });

  test('AC21 a button of the contact bar opens its channel at once and sends generate_lead with route_contact_bar', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await stubChats(page.context());
    await openHydrated(page, '/en/routes/da-nang-to-hoi-an');
    await recordClicks(page);
    const bar = contactBar(page);

    await clickChat(page, bar.getByRole('link', { name: 'WhatsApp' }));
    await clickChat(page, bar.getByRole('link', { name: 'Zalo' }));

    await expect
      .poll(() => leadsOf(page))
      .toEqual([
        { lead_source: 'whatsapp', lead_location: 'route_contact_bar' },
        { lead_source: 'zalo', lead_location: 'route_contact_bar' },
      ]);
    expect(await clicksPreventedOf(page)).toEqual([false, false]);
  });

  test('AC21 a button of the call to action opens its channel at once and sends generate_lead with route_cta', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openHydrated(page, '/en/routes/da-nang-to-hoi-an');
    await recordClicks(page);
    const cta = page.getByRole('region', { name: 'Ready to book? Message us.', exact: true });

    await clickChat(page, cta.getByRole('link', { name: 'KakaoTalk' }));

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'kakaotalk', lead_location: 'route_cta' }]);
    expect(await clicksPreventedOf(page)).toEqual([false]);
  });
});
