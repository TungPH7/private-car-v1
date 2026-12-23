import { readFileSync } from "node:fs";

import { type Browser, expect, type Page } from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// Epic PCAR-52. A place through both apps (Story PCAR-85, AC37 of docs/specs/PCAR-52/spec.md), with the Marble
// Mountains of the seed, a stop of Huế → Hội An (USR-ROUT02.16):
// - the owner gives it a new English name on its form in the admin (ADM-ROUT04.10) and saves; within 30 seconds the
//   English page of the route, /en/routes/hue-to-hoi-an, shows the new name among its stops;
// - the owner asks to delete it (ADM-ROUT04.17): the admin names the route using it and deletes nothing (.18), and the
//   route page still shows the stop. A tour uses it too, so the admin names that one as well (PCAR-127); tours are the
//   part of e2e/place-in-tour.spec.ts.
//
// Tagged @local: only the apps started here reach this api, and the test saves a place of the seed on it. It runs
// serially and puts the name of the seed back after each test, as the E2E of the web reads it
// (apps/web/e2e/route-page-details.spec.ts): run it on its own, not next to those. The admin speaks English here.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;
const STOP = "Marble Mountains";
const ROUTE = "Hue → Hoi An";
const ROUTE_PAGE = "/en/routes/hue-to-hoi-an";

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

async function openStop(browser: Browser): Promise<Page> {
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
  await page.goto("/places");
  await page.getByRole("link", { name: STOP, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `Edit place: ${STOP}`,
  );
  return page;
}

/** The field "Place name" of the English tab, the tab the form opens on. */
function placeName(admin: Page) {
  return admin
    .getByRole("tabpanel")
    .getByRole("textbox", { name: "Place name" });
}

/** Gives the place the English name `name` and saves, from a fresh form. */
async function saveName(admin: Page, name: string): Promise<void> {
  await admin.reload();
  await expect(placeName(admin)).toBeVisible();
  if ((await placeName(admin).inputValue()) === name) return;
  await placeName(admin).fill(name);
  await admin.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
    SAVED_AT,
  );
}

/** The names of the stops of the route page, in order. */
function stops(web: Page) {
  return web
    .getByRole("region", { name: "Stops along the way", exact: true })
    .getByRole("heading", { level: 3 });
}

test.describe.configure({ mode: "serial" });

test.describe("a place through the admin and the web @local", () => {
  let admin: Page;

  test.beforeAll(async ({ browser }) => {
    admin = await openStop(browser);
  });

  test.afterEach(async () => {
    // Back to the name of the seed, whatever a failed test left.
    await saveName(admin, STOP);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC37 a new name of a place shows on the page of a route that stops there within 30 seconds", async ({
    page,
  }) => {
    // Given the route page shows the name of the seed.
    await page.goto(ROUTE_PAGE);
    await expect(stops(page)).toContainText([STOP]);
    const newName = `${STOP} E2E ${String(Date.now())}`;

    await placeName(admin).fill(newName);
    await admin.getByRole("button", { name: "Save" }).click();

    await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
      SAVED_AT,
    );
    await expect(async () => {
      await page.goto(ROUTE_PAGE);
      await expect(stops(page)).toContainText([newName], { timeout: 1000 });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });

  test("AC37 a place a route uses is not deleted: the admin names the route, and its page still stops there", async ({
    page,
  }) => {
    const area = admin.getByRole("region", { name: "Delete place" });

    await area.getByRole("button", { name: "Delete place" }).click();

    await expect(area.getByRole("alert")).toContainText(
      `"${STOP}" was not deleted: it is used by route ${ROUTE}; day trip `,
    );
    await expect(admin.getByRole("alertdialog")).toHaveCount(0);
    await page.goto(ROUTE_PAGE);
    await expect(stops(page)).toContainText([STOP]);
  });
});
