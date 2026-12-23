import { readFileSync } from "node:fs";

import { type Browser, expect, type Page } from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// The order of the tours through both apps (Story PCAR-121, AC14 of docs/specs/PCAR-104/spec.md): the owner swaps two
// tours on the Day trips page of the admin (ADM-TRIP01), at 1440 px and at 390 px, and saves; within 30 seconds the list
// of day trips of the web, /en/day-trips (USR-TRIP01), and the column "Popular day trips" of its footer (USR-HOME01.31)
// show them in the new order. The api asks the web to revalidate its tours after the commit.
//
// Tagged @local: only the apps started here reach this api, and the test saves an order on it. It runs serially and puts
// the order back after each test, as the E2E of the web reads that order: run it on its own, not next to those. The
// files of e2e/ run one at a time (the project shared of playwright.config.ts). The admin speaks English here, so the
// names of its rows are those of the cards of /en/day-trips.
//
// The test moves the first two tours of the list, which the seed shows on the web and which the footer has among its
// first five.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;
const WEB_LIST = "/en/day-trips";
/** The H1 of /en/day-trips, which names its list of cards. */
const WEB_LIST_NAME = "Private day trips in Central Vietnam";

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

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

async function openTours(browser: Browser): Promise<Page> {
  const adminUrl = localAdminUrl();
  const context = await browser.newContext({
    baseURL: adminUrl,
    viewport: DESKTOP,
  });
  await context.addInitScript(
    `localStorage.setItem('${LANGUAGE_KEY}', 'en');`,
  );
  const page = await context.newPage();
  // The sign-in of the E2E of the admin, as the admin of where it runs. A dynamic import: apps/admin is an ES module
  // package and this folder is not, so a static import would be a require() of ESM.
  const { signIn } = await import("../apps/admin/e2e/support/sign-in");
  await signIn(page, adminUrl);
  await page.goto("/day-trips");
  await expect(tourRows(page).first()).toBeVisible();
  return page;
}

function tourRows(admin: Page) {
  return admin
    .getByRole("list", { name: "Day trip list" })
    .locator(":scope > li");
}

/** The names of the rows of the Day trips page, in order. */
function adminOrder(admin: Page): Promise<string[]> {
  return tourRows(admin).locator(".rows__title").allInnerTexts();
}

/** The Up or Down button of the tour `name`. */
function moveButton(admin: Page, name: string, step: "up" | "down") {
  return admin.getByRole("button", {
    name: `Move the day trip ${name} ${step}`,
    exact: true,
  });
}

/** Puts `above` back before `below` with its Up button, then saves, unless it is before it already. */
async function putAbove(
  admin: Page,
  above: string,
  below: string,
): Promise<void> {
  await admin.reload();
  await expect(tourRows(admin).first()).toBeVisible();
  const isAbove = async () => {
    const names = await adminOrder(admin);
    expect(names).toContain(above);
    expect(names).toContain(below);
    return names.indexOf(above) < names.indexOf(below);
  };
  while (!(await isAbove())) await moveButton(admin, above, "up").click();
  const save = admin.getByRole("button", { name: "Save order" });
  if (await save.isVisible()) {
    await save.click();
    await expect(save).toBeHidden();
  }
}

/** The names of the cards of /en/day-trips, in order. */
function webCards(web: Page): Promise<string[]> {
  return web
    .getByRole("main")
    .getByRole("list", { name: WEB_LIST_NAME })
    .getByRole("heading", { level: 2 })
    .allInnerTexts();
}

/** The names of the links of the column "Popular day trips" of the footer, in order. */
function webFooter(web: Page): Promise<string[]> {
  return web
    .getByRole("contentinfo")
    .getByRole("navigation", { name: "Popular day trips" })
    .getByRole("link")
    .allInnerTexts();
}

test.describe.configure({ mode: "serial" });

test.describe("the order of the tours through the admin and the web @local", () => {
  let admin: Page;
  let first: string;
  let second: string;

  test.beforeAll(async ({ browser }) => {
    admin = await openTours(browser);
    const [firstName, secondName] = await adminOrder(admin);
    if (!firstName || !secondName)
      throw new Error("The seed has fewer than two tours");
    first = firstName;
    second = secondName;
  });

  test.afterEach(async () => {
    // Back to the order the test found, whatever a failed test left.
    await admin.setViewportSize(DESKTOP);
    await putAbove(admin, first, second);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  for (const viewport of [DESKTOP, PHONE]) {
    test(`AC14 swapping the first two tours and saving, at ${viewport.width} px, shows the new order on the web and in its footer within 30 seconds`, async ({
      page,
    }) => {
      // Given the first two tours are in the same order on the admin and on the web.
      await admin.setViewportSize(viewport);
      await expect(async () => {
        await page.goto(WEB_LIST);
        expect((await webCards(page)).slice(0, 2)).toEqual([first, second]);
        expect((await webFooter(page)).slice(0, 2)).toEqual([first, second]);
      }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

      await moveButton(admin, first, "down").click();
      await admin.getByRole("button", { name: "Save order" }).click();

      // The save status is in the top bar on a desktop, under the list on a phone (ADM-TRIP01.2).
      await expect(
        admin.getByRole("status").filter({ hasText: SAVED_AT, visible: true }),
      ).toHaveCount(1);
      expect((await adminOrder(admin)).slice(0, 2)).toEqual([second, first]);
      await expect(async () => {
        await page.goto(WEB_LIST);
        expect((await webCards(page)).slice(0, 2)).toEqual([second, first]);
        expect((await webFooter(page)).slice(0, 2)).toEqual([second, first]);
      }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    });
  }
});
