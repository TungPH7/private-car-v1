import { readFileSync } from "node:fs";

import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
} from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// Epic PCAR-104. A tour added and edited in the admin, seen on the web (Story PCAR-124; AC15 and the last case of AC16 of
// docs/specs/PCAR-104/spec.md): the owner adds a tour on its form (ADM-TRIP02), with a place and a free text in its
// itinerary, hidden, then shows it; within 30 seconds its page, the list of day trips and the footer have it. A new 7-seat
// price shows on its card, its price block and its "from" price; hiding it takes it off every place of the web in every
// language, and showing it brings it back at the same URL. The api asks the web to revalidate its tours after each
// commit, with no build.
//
// Tagged @local: only the apps started here reach this api, and the tests save on it. The tour is the test's own, with a
// name and slugs of its own: the admin deletes no tour, so each run adds one, left hidden and last at the end. The tests
// run serially, on the tour the first one adds. The footer lists the first 5 visible tours, so a test moves the tour to
// the top of the Day trips page for it, and afterEach puts it back at the bottom, where the order of the seed is again
// what the other E2E read (apps/web/e2e/day-trips.spec.ts, e2e/tour-order.spec.ts): run this file on its own, not next to
// those. The files of e2e/ run one at a time (the project shared of playwright.config.ts). The admin speaks English here.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;
const STAMP = String(Date.now());
/** Places of the seed. */
const START = "Hue";
const STOP = "Imperial City";
/** The free text of the second line of the itinerary. */
const LUNCH = { en: "E2E lunch by the river", vi: "E2E ăn trưa bên sông" };
const TOUR = {
  en: { slug: `e2e-tour-${STAMP}`, name: `E2E Tour ${STAMP}` },
  vi: { slug: `e2e-tour-vi-${STAMP}`, name: `E2E Tour tiếng Việt ${STAMP}` },
} as const;
const TOUR_PAGE = `/en/day-trips/${TOUR.en.slug}`;
const TOUR_PAGE_VI = `/vi/day-trips/${TOUR.vi.slug}`;
const WEB_LIST = "/en/day-trips";
/** The H1 of /en/day-trips, which names its list of cards. */
const WEB_LIST_NAME = "Private day trips in Central Vietnam";

/** The admin Playwright starts here: its port of .ai-orchestrator/project.yaml, moved by the offset of the lane. */
function localAdminUrl(): string {
  const config = parse(
    readFileSync(".ai-orchestrator/project.yaml", "utf8"),
  ) as {
    apps: { admin: { port: { default: number } } };
  };
  const offset = Number(process.env["AO_PORT_OFFSET"] ?? 0) || 0;
  return `http://localhost:${config.apps.admin.port.default + offset}`;
}

async function openAdmin(browser: Browser): Promise<Page> {
  const adminUrl = localAdminUrl();
  const context = await browser.newContext({
    baseURL: adminUrl,
    viewport: { width: 1440, height: 900 },
  });
  await context.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'en');`);
  const page = await context.newPage();
  // The sign-in of the E2E of the admin, as the admin of where it runs. A dynamic import: apps/admin is an ES module
  // package and this folder is not, so a static import would be a require() of ESM.
  const { signIn } = await import("../apps/admin/e2e/support/sign-in");
  await signIn(page, adminUrl);
  return page;
}

function panel(admin: Page) {
  return admin.getByRole("tabpanel");
}

function errorSummary(admin: Page) {
  return admin.locator(".alert-summary");
}

async function saveForm(admin: Page): Promise<void> {
  await admin.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
    SAVED_AT,
  );
}

/** Opens the form of the tour `id` afresh, at the version the api has now. */
async function openTour(admin: Page, id: string): Promise<void> {
  await admin.goto(`/day-trips/${id}`);
  await expect(admin.getByRole("heading", { level: 1 })).toHaveText(
    `Edit day trip: ${TOUR.en.name}`,
  );
}

/** Publishes the language of the tab in view, with every field its SEO needs. */
async function publish(
  admin: Page,
  translation: { slug: string; name: string },
): Promise<void> {
  await panel(admin).getByRole("button", { name: "Published" }).click();
  await panel(admin)
    .getByRole("textbox", { name: "Slug" })
    .fill(translation.slug);
  await panel(admin)
    .getByRole("textbox", { name: "Day trip name (the H1 of the page)" })
    .fill(translation.name);
  await panel(admin)
    .getByRole("textbox", { name: "Title (shown on Google)" })
    .fill(`${translation.name} by car`);
  await panel(admin)
    .getByRole("textbox", { name: "Meta description" })
    .fill(`${translation.name}: a test tour of the E2E, about 6 hours.`);
}

async function setVisible(admin: Page, id: string, visible: boolean) {
  await openTour(admin, id);
  const toggle = admin.getByRole("switch", { name: "Visible on the web" });
  if ((await toggle.getAttribute("aria-checked")) !== String(visible))
    await toggle.click();
  await saveForm(admin);
}

/** Moves the tour `id` to the top or the bottom of the Day trips page with Up or Down, then saves the order. */
async function moveTour(admin: Page, id: string, to: "top" | "bottom") {
  await admin.goto("/day-trips");
  const button = admin
    .getByRole("list", { name: "Day trip list" })
    .locator(":scope > li")
    .filter({ has: admin.locator(`a[href="/day-trips/${id}"]`) })
    .getByRole("button", { name: to === "top" ? / up$/ : / down$/ });
  await expect(button).toBeVisible();
  while ((await button.getAttribute("aria-disabled")) !== "true")
    await button.click();
  const save = admin.getByRole("button", { name: "Save order" });
  if (await save.isVisible()) {
    await save.click();
    await expect(save).toBeHidden();
  }
}

/** The status of a page of the web, as a guest gets it. */
async function statusOf(request: APIRequestContext, path: string) {
  return (await request.get(path, { maxRedirects: 0 })).status();
}

/** Whether `/sitemap.xml` lists the page at `path`. */
async function sitemapHas(request: APIRequestContext, path: string) {
  const xml = await (await request.get("/sitemap.xml")).text();
  return xml.includes(`${path}</loc>`);
}

/** The card of the tour on /en/day-trips, by its link. */
function tourCard(web: Page) {
  return web
    .getByRole("main")
    .getByRole("list", { name: WEB_LIST_NAME })
    .locator(":scope > li")
    .filter({ has: web.locator(`a[href="${TOUR_PAGE}"]`) });
}

/** The link of the tour in the column "Popular day trips" of the footer. */
function footerLink(web: Page) {
  return web
    .getByRole("contentinfo")
    .getByRole("navigation", { name: "Popular day trips" })
    .getByRole("link", { name: TOUR.en.name });
}

test.describe.configure({ mode: "serial" });

test.describe("a tour added and edited in the admin, on the web @local", () => {
  test.describe.configure({ timeout: 180_000 });
  let admin: Page;
  let tourId = "";

  test.beforeAll(async ({ browser }) => {
    admin = await openAdmin(browser);
  });

  test.afterEach(async () => {
    // Back to the order of the seed for the web: the tour of the test last, where a new tour goes.
    if (tourId !== "") await moveTour(admin, tourId, "bottom");
  });

  test.afterAll(async () => {
    // The admin deletes no tour: the tour of the test stays, hidden, off the web.
    if (tourId !== "") await setVisible(admin, tourId, false);
    await admin.context().close();
  });

  test("AC15 a new tour saved hidden, then shown, has its page, a card and a footer link within 30 seconds", async ({
    page,
    request,
  }) => {
    await admin.goto("/day-trips");
    await admin.getByRole("link", { name: "Add day trip" }).click();
    await expect(admin.getByRole("heading", { level: 1 })).toHaveText(
      "Add day trip",
    );
    await admin
      .getByRole("combobox", { name: "Departure city" })
      .selectOption({ label: START });
    await admin.getByRole("textbox", { name: "Duration, min" }).fill("360");
    await admin
      .getByRole("textbox", { name: "Price of the 7-seat car, dong" })
      .fill("900000");
    // A place line at 08:30, then a free text line at 12:00.
    await admin.getByRole("button", { name: "Add line" }).click();
    await admin.getByRole("textbox", { name: "Time, line 1" }).fill("08:30");
    await admin
      .getByRole("combobox", { name: "Place, line 1" })
      .selectOption({ label: STOP });
    await admin.getByRole("button", { name: "Add line" }).click();
    await admin.getByRole("textbox", { name: "Time, line 2" }).fill("12:00");
    await admin
      .getByRole("group", { name: "Kind of line, line 2" })
      .getByRole("button", { name: "Free text" })
      .click();
    await admin.getByRole("button", { name: "Enter text, line 2" }).click();
    const lunch = panel(admin).getByRole("textbox", { name: "Line 2 · 12:00" });
    await expect(lunch).toBeFocused();
    await lunch.fill(LUNCH.en);
    await publish(admin, TOUR.en);

    await saveForm(admin);

    // Saved hidden, at its own URL.
    await expect(admin).toHaveURL(/\/day-trips\/[0-9a-f-]{36}$/);
    tourId = new URL(admin.url()).pathname.split("/").at(-1) ?? "";
    await expect(
      admin.getByRole("switch", { name: "Visible on the web" }),
    ).toHaveAttribute("aria-checked", "false");
    expect(await statusOf(request, TOUR_PAGE)).toBe(404);

    await setVisible(admin, tourId, true);
    await moveTour(admin, tourId, "top");

    await expect(async () => {
      const response = await page.goto(TOUR_PAGE);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        TOUR.en.name,
        { timeout: 1000 },
      );
      await page.goto(WEB_LIST);
      await expect(tourCard(page)).toHaveCount(1, { timeout: 1000 });
      await expect(footerLink(page)).toHaveAttribute("href", TOUR_PAGE, {
        timeout: 1000,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await page.goto(TOUR_PAGE);
    const lines = page.locator("ol.ld-timeline > li");
    await expect(lines).toHaveCount(2);
    await expect(lines.nth(0)).toContainText(STOP);
    await expect(lines.nth(1)).toContainText(LUNCH.en);
  });

  test("AC15 a new 7-seat price shows on the card, in the price block and as the from price within 30 seconds", async ({
    page,
  }) => {
    // Given the tour shows 900,000 VND on the web.
    await page.goto(TOUR_PAGE);
    await expect(page.locator(".ld-price-chip")).toContainText("900,000 VND");
    await openTour(admin, tourId);

    await admin
      .getByRole("textbox", { name: "Price of the 7-seat car, dong" })
      .fill("950.000");
    await saveForm(admin);

    await expect(async () => {
      await page.goto(TOUR_PAGE);
      await expect(page.locator(".ld-price-chip")).toContainText(
        "950,000 VND",
        {
          timeout: 1000,
        },
      );
      await expect(
        page.getByRole("region", { name: "Prices by car" }),
      ).toContainText("950,000 VND", { timeout: 1000 });
      await page.goto(WEB_LIST);
      await expect(tourCard(page)).toContainText("950,000 VND", {
        timeout: 1000,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });

  test("AC16 a Draft may miss the text of a line; once Published, the line asks for it and nothing is saved until it is there", async ({
    request,
  }) => {
    // Given the tour was saved with the text of line 2 in English only, Vietnamese a Draft.
    await openTour(admin, tourId);
    await admin.getByRole("tab", { name: /^Tiếng Việt/ }).click();
    const lunch = panel(admin).getByRole("textbox", { name: "Line 2 · 12:00" });
    await expect(lunch).toHaveValue("");
    await publish(admin, TOUR.vi);

    await admin.getByRole("button", { name: "Save" }).click();

    await expect(errorSummary(admin).getByRole("link")).toHaveText([
      "Vietnamese, Line 2 · 12:00: Enter the text of this line.",
    ]);
    await expect(lunch).toHaveAttribute("aria-invalid", "true");
    expect(await statusOf(request, TOUR_PAGE_VI)).toBe(404);

    await lunch.fill(LUNCH.vi);
    await saveForm(admin);

    await expect(async () => {
      expect(await statusOf(request, TOUR_PAGE_VI)).toBe(200);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });

  test("AC15 hiding the tour takes it off the web in every language within 30 seconds, and showing it again brings it back at the same URL", async ({
    page,
    request,
  }) => {
    // Given the tour is visible in English and in Vietnamese, first on the Day trips page, so in the footer too.
    await moveTour(admin, tourId, "top");
    await expect(async () => {
      await page.goto(WEB_LIST);
      await expect(tourCard(page)).toHaveCount(1, { timeout: 1000 });
      await expect(footerLink(page)).toHaveCount(1, { timeout: 1000 });
      expect(await sitemapHas(request, TOUR_PAGE)).toBe(true);
      expect(await sitemapHas(request, TOUR_PAGE_VI)).toBe(true);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

    await setVisible(admin, tourId, false);

    await expect(async () => {
      expect(await statusOf(request, TOUR_PAGE)).toBe(404);
      expect(await statusOf(request, TOUR_PAGE_VI)).toBe(404);
      expect(await sitemapHas(request, TOUR_PAGE)).toBe(false);
      expect(await sitemapHas(request, TOUR_PAGE_VI)).toBe(false);
      await page.goto(WEB_LIST);
      await expect(
        page.getByRole("main").getByRole("list", { name: WEB_LIST_NAME }),
      ).toBeVisible({ timeout: 1000 });
      await expect(tourCard(page)).toHaveCount(0, { timeout: 1000 });
      await expect(footerLink(page)).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

    await setVisible(admin, tourId, true);

    await expect(async () => {
      expect(await statusOf(request, TOUR_PAGE)).toBe(200);
      expect(await statusOf(request, TOUR_PAGE_VI)).toBe(200);
      expect(await sitemapHas(request, TOUR_PAGE)).toBe(true);
      await page.goto(WEB_LIST);
      await expect(tourCard(page)).toHaveCount(1, { timeout: 1000 });
      await expect(footerLink(page)).toHaveAttribute("href", TOUR_PAGE, {
        timeout: 1000,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });
});
