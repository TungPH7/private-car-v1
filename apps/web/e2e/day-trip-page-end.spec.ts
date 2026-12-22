import { expect, type Locator, type Page } from '@playwright/test';

import {
  clickChat,
  clicksPreventedOf,
  leadsOf,
  openHydrated,
  recordClicks,
  stubChats,
} from './support/chats';
import { collectErrors } from './support/engines';
import { test } from './support/fixtures';
import { headingsOf, htmlOf, tagsOf } from './support/html';

// Epic PCAR-104 (Story PCAR-115). The end of the page of a tour /{locale}/day-trips/{slug}: at most 3 other day trips
// from the same city, each named by an H3, in the order of the admin (USR-TRIP02.26; AC21, and Kiểm 13 of the SEO
// section of the SPEC); the call to action with the chat buttons (USR-TRIP02.23); and on a phone the contact bar fixed
// at the bottom of the screen (USR-TRIP02.25). A click on a chat button sends generate_lead with day_trip_cta or
// day_trip_contact_bar (NFR11).
//
// The tests run on the seed of the dev profile (PCAR-110), so they are tagged @local: five visible tours start in Hue,
// in the order 3 Sites, 4 Sites, 5 Sites (no cover), DMZ, Khe Sanh; the one tour from Hoi An is My Son, and of the two
// from Da Nang, Ba Na Hills is hidden. Nothing goes to Google or to a chat app: support/google.ts and support/chats.ts
// answer them here.

/** A phone of 390 px, as in AC4. */
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The six channels of the seed, in the order of the design. */
const CHANNELS = ['WhatsApp', 'KakaoTalk', 'LINE', 'Zalo', 'Messenger', 'Call'];

const HUE_TOUR_EN = '/en/day-trips/hue-city-tour-3-sites';
const HUE_TOUR_VI = '/vi/day-trips/hue-city-tour-3-diem';

/** The other day trips of Hue City Tour – 3 Sites, in each language of AC21: the title, and the cards in order. */
const MORE_DAY_TRIPS = [
  {
    path: HUE_TOUR_EN,
    title: 'More day trips from Hue',
    cards: [
      {
        name: 'Hue City Tour – 4 Sites',
        href: '/en/day-trips/hue-city-tour-4-sites',
        meta: 'From Hue · ≈ 9 hours',
      },
      {
        name: 'Hue City Tour – 5 Sites',
        href: '/en/day-trips/hue-city-tour-5-sites',
        meta: 'From Hue · ≈ 10 hours',
      },
      {
        name: 'DMZ Tour from Hue',
        href: '/en/day-trips/hue-dmz-tour',
        meta: 'From Hue · ≈ 10 hours',
      },
    ],
  },
  {
    path: HUE_TOUR_VI,
    title: 'Các tour khác từ Huế',
    cards: [
      {
        name: 'Huế City Tour – 4 Điểm',
        href: '/vi/day-trips/hue-city-tour-4-diem',
        meta: 'Từ Huế · ≈ 9 giờ',
      },
      {
        name: 'Huế City Tour – 5 Điểm',
        href: '/vi/day-trips/hue-city-tour-5-diem',
        meta: 'Từ Huế · ≈ 10 giờ',
      },
      {
        name: 'Tour DMZ từ Huế',
        href: '/vi/day-trips/hue-dmz-tour',
        meta: 'Từ Huế · ≈ 10 giờ',
      },
    ],
  },
] as const;

/** Text with the spaces of Intl as plain spaces. */
const plain = (text: string | null): string => (text ?? '').replace(/\s+/g, ' ').trim();

/** The section of the other day trips from the same city. */
const moreDayTrips = (page: Page, title = 'More day trips from Hue'): Locator =>
  page.getByRole('region', { name: title, exact: true });

/** The call to action at the end of the page. */
const callToAction = (page: Page): Locator =>
  page.getByRole('region', { name: 'Ready to book? Message us.', exact: true });

/** The contact bar at the bottom of the screen. */
const contactBar = (page: Page): Locator =>
  page.getByRole('navigation', { name: 'Contact', exact: true });

test.describe('the end of the page of a tour on the seed @local', () => {
  for (const { path, title, cards } of MORE_DAY_TRIPS) {
    test(`AC21 ${path} ends with "${title}" and the first three other tours, in the order of the admin`, async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await page.goto(path);

      const more = moreDayTrips(page, title);
      await expect(more.getByRole('heading', { level: 2 })).toHaveText(title);
      const articles = more.getByRole('article');
      await expect(articles).toHaveCount(3);
      for (const [index, card] of cards.entries()) {
        const article = articles.nth(index);
        const heading = article.getByRole('heading', { level: 3 });
        await expect(heading).toHaveText(card.name);
        await expect(heading.getByRole('link', { name: card.name, exact: true })).toHaveAttribute(
          'href',
          card.href,
        );
        await expect(article.getByRole('link')).toHaveCount(1);
        expect(plain(await article.textContent())).toContain(card.meta);
      }
      expect(errors).toEqual([]);
    });
  }

  test('AC21 each card has the cover or the ld-photo placeholder, and the price of each car, as the card of the list', async ({
    page,
  }) => {
    /** What a card shows: its text, and whether it has a photo. */
    const cardOf = async (card: Locator) => ({
      text: plain(await card.textContent()),
      photos: await card.locator('img').count(),
      media: await card.locator('.ld-route-card__media').count(),
      prices: await card.locator('.ld-route-card__price').count(),
    });
    const names = ['Hue City Tour – 4 Sites', 'Hue City Tour – 5 Sites', 'DMZ Tour from Hue'];

    await page.goto('/en/day-trips');
    const listed = [];
    for (const name of names) {
      listed.push(
        await cardOf(page.getByRole('article').filter({ has: page.getByRole('link', { name }) })),
      );
    }
    await page.goto(HUE_TOUR_EN);
    const more = moreDayTrips(page).getByRole('article');
    const shown = [];
    for (const index of names.keys()) shown.push(await cardOf(more.nth(index)));

    expect(shown).toEqual(listed);
    // 5 Sites has no cover in the seed; both cars have a price in each tour.
    expect(shown.map(({ photos }) => photos)).toEqual([1, 0, 1]);
    expect(shown.map(({ media }) => media)).toEqual([1, 1, 1]);
    expect(shown.map(({ prices }) => prices)).toEqual([2, 2, 2]);
  });

  test('AC21 the block is in the HTML of the server, after what the price includes and before the call to action, its images lazy', async ({
    request,
  }) => {
    for (const { path, title, cards } of MORE_DAY_TRIPS) {
      const { status, html } = await htmlOf(request, path);

      expect(status).toBe(200);
      const headings = headingsOf(html);
      const at = headings.findIndex(({ text }) => text === title);
      expect(headings.slice(at, at + 5)).toEqual([
        { level: 2, text: title },
        ...cards.map(({ name }) => ({ level: 3, text: name })),
        {
          level: 2,
          text: path.startsWith('/vi')
            ? 'Sẵn sàng đặt tour? Nhắn cho chúng tôi.'
            : 'Ready to book? Message us.',
        },
      ]);
      expect(headings.slice(0, at).map(({ text }) => text)).toContain(
        path.startsWith('/vi') ? 'Giá đã gồm gì' : "What's included",
      );
      // The cover of the page is the one image that loads first (NFR5).
      const images = tagsOf(html, 'img');
      expect(images.filter((image) => image['fetchpriority'] === 'high')).toHaveLength(1);
      const block = html.slice(html.indexOf(cards[0].href));
      for (const image of tagsOf(block, 'img')) {
        expect(image['loading']).toBe('lazy');
        expect(image['alt']).toBe('');
      }
    }
  });

  test('AC21 a click on a card opens the page of that tour in the language of the page', async ({
    page,
  }) => {
    await page.goto(HUE_TOUR_VI);

    await moreDayTrips(page, 'Các tour khác từ Huế')
      .getByRole('link', { name: 'Tour DMZ từ Huế', exact: true })
      .click();

    await expect(page).toHaveURL(/\/vi\/day-trips\/hue-dmz-tour$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tour DMZ từ Huế');
  });

  for (const { tour, path } of [
    { tour: 'My Son, the one tour from Hoi An', path: '/en/day-trips/hoi-an-my-son-tour' },
    {
      tour: 'Marble Mountains, while Ba Na Hills is hidden',
      path: '/en/day-trips/da-nang-marble-mountains-tour',
    },
  ]) {
    test(`AC21 ${tour}, has no block, not even its H2`, async ({ request }) => {
      const { status, html } = await htmlOf(request, path);

      expect(status).toBe(200);
      const headings = headingsOf(html).map(({ text }) => text);
      expect(headings).toContain('Ready to book? Message us.');
      expect(headings.filter((text) => text.startsWith('More day trips'))).toEqual([]);
      expect(html).not.toContain('ld-route-card');
    });
  }

  test('AC21 the cards stand in three columns on a desktop, and in a row that scrolls sideways at 390 px, with no scroll of the page', async ({
    page,
  }) => {
    const tops = () =>
      moreDayTrips(page)
        .getByRole('article')
        .evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().top)));
    for (const viewport of [DESKTOP, PHONE]) {
      await page.setViewportSize(viewport);
      await page.goto(HUE_TOUR_EN);

      expect(new Set(await tops()).size, `at ${viewport.width} px`).toBe(1);
      const widths = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(widths[0], `at ${viewport.width} px`).toBe(widths[1]);
    }

    // At 390 px, the last card starts off the screen and the focus brings it in.
    const last = moreDayTrips(page).getByRole('link').nth(2);
    await expect(moreDayTrips(page).getByRole('article').nth(2)).not.toBeInViewport();
    await last.focus();
    await expect(moreDayTrips(page).getByRole('article').nth(2)).toBeInViewport();
  });

  test('AC7 the call to action has the words of the page and every channel, and sends generate_lead with day_trip_cta', async ({
    page,
  }) => {
    await stubChats(page.context());
    await openHydrated(page, HUE_TOUR_EN);
    await recordClicks(page);
    const cta = callToAction(page);

    await expect(cta.getByText('Tell us the date and the number of passengers.')).toBeVisible();
    await expect(cta.getByRole('link')).toHaveText(CHANNELS);
    await clickChat(page, cta.getByRole('link', { name: 'KakaoTalk' }));

    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'kakaotalk', lead_location: 'day_trip_cta' }]);
    expect(await clicksPreventedOf(page)).toEqual([false]);
  });

  test('AC7 at 390 px the contact bar stays at the bottom of the screen, covers nothing, and sends generate_lead with day_trip_contact_bar', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await stubChats(page.context());
    await openHydrated(page, HUE_TOUR_EN);
    await recordClicks(page);

    const bar = contactBar(page);
    await expect(bar.getByRole('link')).toHaveText(CHANNELS);
    const maxScroll = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    for (const y of [0, Math.round(maxScroll / 2), maxScroll]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      const box = (await bar.boundingBox())!;
      expect(Math.round(box.y + box.height), `scrolled to ${y}`).toBe(PHONE.height);
    }
    // At the end of the page, the lowest text or control of the footer lies above the bar.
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
    expect(lowest).toBeLessThanOrEqual((await bar.boundingBox())!.y);

    await clickChat(page, bar.getByRole('link', { name: 'WhatsApp' }));
    await expect
      .poll(() => leadsOf(page))
      .toEqual([{ lead_source: 'whatsapp', lead_location: 'day_trip_contact_bar' }]);
    expect(await clicksPreventedOf(page)).toEqual([false]);
  });

  test('AC7 from 900 px there is no contact bar', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(HUE_TOUR_EN);

    await expect(contactBar(page)).toBeHidden();
  });
});
