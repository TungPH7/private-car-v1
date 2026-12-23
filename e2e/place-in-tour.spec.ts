import { readFileSync } from "node:fs";

import { type Browser, expect, type Page } from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// Epic PCAR-104. A place that tours use, through both apps (Story PCAR-127, AC17 of docs/specs/PCAR-104/spec.md), with
// the places and the tours of the seed:
// - the owner asks to delete a departure city or a place of an itinerary (ADM-ROUT04.17): the admin deletes nothing and
//   names the tours and the routes using it, each a link to its form (.18), and the page of the tour is still there;
// - the owner gives such a place a new English name (ADM-ROUT04.10) and saves; within 30 seconds the page of the tour
//   shows it, in the sentence that opens the page for the departure city, in the itinerary for a place of it.
//
// Tagged @local: only the apps started here reach this api, and the tests save places of the seed on it. They run
// serially and put the name of the seed back after each test, as the E2E of the web reads it
// (apps/web/e2e/day-trip-page.spec.ts): run this file on its own, not next to those. The admin speaks English here.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;

/** The departure city of the Hue tours, which routes use too. */
const HUE = "Hue";
/** A place of the itinerary of the Hue city tours, which no route uses. */
const PAGODA = "Thien Mu Pagoda";
/** The departure city of the My Son tour. */
const HOI_AN = "Hoi An";
const CITY_TOUR = {
  id: "01970000-0000-7000-8000-000000000501",
  name: "Hue City Tour – 3 Sites",
  page: "/en/day-trips/hue-city-tour-3-sites",
};
const MY_SON_TOUR_PAGE = "/en/day-trips/hoi-an-my-son-tour";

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
  await context.addInitScript(
    `localStorage.setItem('${LANGUAGE_KEY}', 'en');`,
  );
  const page = await context.newPage();
  // The sign-in of the E2E of the admin, as the admin of where it runs. A dynamic import: apps/admin is an ES module
  // package and this folder is not, so a static import would be a require() of ESM.
  const { signIn } = await import("../apps/admin/e2e/support/sign-in");
  await signIn(page, adminUrl);
  return page;
}

/** Opens the form of a place from the Places page, and returns its URL. */
async function openPlace(admin: Page, name: string): Promise<string> {
  await admin.goto("/places");
  await admin.getByRole("link", { name, exact: true }).click();
  await expect(admin.getByRole("heading", { level: 1 })).toHaveText(
    `Edit place: ${name}`,
  );
  return admin.url();
}

/** Gives the place in view the English name `name`, on the tab its form opens on, and saves. */
async function saveName(admin: Page, name: string): Promise<void> {
  await admin
    .getByRole("tabpanel")
    .getByRole("textbox", { name: "Place name" })
    .fill(name);
  await admin.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
    SAVED_AT,
  );
}

function deleteArea(admin: Page) {
  return admin.getByRole("region", { name: "Delete place" });
}

/** The places and texts of the itinerary of the page of a tour, in order. */
function itinerary(web: Page) {
  return web.locator("ol.ld-timeline > li");
}

test.describe.configure({ mode: "serial" });

test.describe("a place that tours use, through the admin and the web @local", () => {
  test.describe.configure({ timeout: 90_000 });
  let admin: Page;
  /** The place a test renamed, and its name in the seed. */
  let renamed: { url: string; name: string } | null = null;

  test.beforeAll(async ({ browser }) => {
    admin = await openAdmin(browser);
  });

  test.afterEach(async () => {
    if (renamed === null) return;
    // Back to the name of the seed, whatever a failed test left.
    await admin.goto(renamed.url);
    await saveName(admin, renamed.name);
    renamed = null;
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC17 a departure city is not deleted: the admin names the routes and the tours using it, and a tour opens from its name", async ({
    page,
  }) => {
    await openPlace(admin, HUE);
    const area = deleteArea(admin);

    await area.getByRole("button", { name: "Delete place" }).click();

    const message = area.getByRole("alert");
    await expect(message).toContainText(
      `"${HUE}" was not deleted: it is used by route `,
    );
    await expect(message).toContainText("route Hue → Hoi An; ");
    await expect(message).toContainText(`day trip ${CITY_TOUR.name}`);
    await expect(message).toContainText("day trip DMZ Tour from Hue");
    await expect(admin.getByRole("alertdialog")).toHaveCount(0);

    await message.getByRole("link", { name: CITY_TOUR.name }).click();

    await expect(admin).toHaveURL(new RegExp(`/day-trips/${CITY_TOUR.id}$`));
    await expect(admin.getByRole("heading", { level: 1 })).toHaveText(
      `Edit day trip: ${CITY_TOUR.name}`,
    );
    // Nothing was deleted: the place is still there, and so is the page of the tour.
    await openPlace(admin, HUE);
    expect((await page.goto(CITY_TOUR.page))?.status()).toBe(200);
  });

  test("AC17 a place of an itinerary that no route uses is not deleted: the admin names its tours, and the tour still stops there", async ({
    page,
  }) => {
    await admin.goto("/places");
    await expect(
      admin
        .getByRole("list", { name: "Place list" })
        .locator(":scope > li")
        .filter({ hasText: PAGODA })
        .getByText(/^Used by \d+ day trips$/),
    ).toBeVisible();
    await openPlace(admin, PAGODA);
    const area = deleteArea(admin);

    await area.getByRole("button", { name: "Delete place" }).click();

    await expect(area.getByRole("alert")).toContainText(
      `"${PAGODA}" was not deleted: it is used by day trip ${CITY_TOUR.name}; `,
    );
    await expect(admin.getByRole("alertdialog")).toHaveCount(0);
    await page.goto(CITY_TOUR.page);
    await expect(itinerary(page).filter({ hasText: PAGODA })).toHaveCount(1);
  });

  test("AC17 a new name of a place of an itinerary shows on the page of its tour within 30 seconds", async ({
    page,
  }) => {
    // Given the page of the tour shows the name of the seed.
    await page.goto(CITY_TOUR.page);
    await expect(itinerary(page).filter({ hasText: PAGODA })).toHaveCount(1);
    const newName = `Pagoda E2E ${String(Date.now())}`;
    renamed = { url: await openPlace(admin, PAGODA), name: PAGODA };

    await saveName(admin, newName);

    await expect(async () => {
      await page.goto(CITY_TOUR.page);
      await expect(itinerary(page).filter({ hasText: newName })).toHaveCount(
        1,
        { timeout: 1000 },
      );
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });

  test("AC17 a new name of a departure city shows on the page of its tour within 30 seconds", async ({
    page,
  }) => {
    // Given the sentence that opens the page of the tour names the city of the seed.
    await page.goto(MY_SON_TOUR_PAGE);
    const main = page.getByRole("main");
    await expect(main).toContainText(`Private day trip from ${HOI_AN}`);
    const newName = `City E2E ${String(Date.now())}`;
    renamed = { url: await openPlace(admin, HOI_AN), name: HOI_AN };

    await saveName(admin, newName);

    await expect(async () => {
      await page.goto(MY_SON_TOUR_PAGE);
      await expect(main).toContainText(`Private day trip from ${newName}`, {
        timeout: 1000,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });
});
