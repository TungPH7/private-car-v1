import { readFileSync } from "node:fs";

import { type Browser, expect, type Page } from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// Epic PCAR-52. The airport pickup through both apps (Story PCAR-81, AC36 and AC23 of docs/specs/PCAR-52/spec.md): the
// owner changes "How long we wait" of Da Nang Airport in English on its form in the admin (ADM-ROUT04.14) and saves;
// within 30 seconds the page of the route Da Nang Airport → Hoi An, /en/routes/da-nang-airport-to-hoi-an (USR-ROUT02.15),
// shows the new text. The api asks the web to revalidate its routes after the commit.
//
// Tagged @local: only the apps started here reach this api, and the test saves the airport of the seed on it. It runs
// serially and puts the text of the seed back after each test, as the E2E of the web reads it
// (apps/web/e2e/route-page-details.spec.ts): run it on its own, not next to those. The admin speaks English here.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;
const AIRPORT = "Da Nang Airport";
const ROUTE_PAGE = "/en/routes/da-nang-airport-to-hoi-an";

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

async function openAirport(browser: Browser): Promise<Page> {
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
  await page.getByRole("link", { name: AIRPORT, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `Edit place: ${AIRPORT}`,
  );
  return page;
}

/** The field "How long we wait" of the English tab, the tab the form opens on. */
function howLongWeWait(admin: Page) {
  return admin
    .getByRole("tabpanel")
    .getByRole("textbox", { name: "How long we wait" });
}

/** Writes `text` in "How long we wait" in English and saves, from a fresh form. */
async function saveHowLongWeWait(admin: Page, text: string): Promise<void> {
  await admin.reload();
  await expect(howLongWeWait(admin)).toBeVisible();
  if ((await howLongWeWait(admin).inputValue()) === text) return;
  await howLongWeWait(admin).fill(text);
  await admin.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
    SAVED_AT,
  );
}

/** The text of the step "How long we wait" in the pickup section of the route page. */
function pickupStep(web: Page) {
  return web
    .getByRole("region", { name: `Pickup at ${AIRPORT}`, exact: true })
    .locator("ol > li")
    .nth(1);
}

test.describe.configure({ mode: "serial" });

test.describe("the airport pickup through the admin and the web @local", () => {
  let admin: Page;
  let seedText: string;

  test.beforeAll(async ({ browser }) => {
    admin = await openAirport(browser);
    seedText = await howLongWeWait(admin).inputValue();
  });

  test.afterEach(async () => {
    // Back to the text of the seed, whatever a failed test left.
    await saveHowLongWeWait(admin, seedText);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC36 a new pickup text of an airport in English shows on the English page of its route within 30 seconds", async ({
    page,
  }) => {
    // Given the route page shows the text of the seed.
    await page.goto(ROUTE_PAGE);
    await expect(pickupStep(page)).toContainText(seedText);
    const newText = `We wait free of charge for up to 75 minutes after your flight lands (E2E ${String(Date.now())}).`;

    await howLongWeWait(admin).fill(newText);
    await admin.getByRole("button", { name: "Save" }).click();

    await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
      SAVED_AT,
    );
    await expect(async () => {
      await page.goto(ROUTE_PAGE);
      await expect(pickupStep(page)).toContainText(newText, { timeout: 1000 });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });
});
