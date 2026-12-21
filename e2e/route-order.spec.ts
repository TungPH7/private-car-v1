import { readFileSync } from "node:fs";

import { type Browser, expect, type Page } from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// The order of the routes through both apps (Story PCAR-88, AC39 of docs/specs/PCAR-52/spec.md): the owner swaps two
// routes on the Routes page of the admin (ADM-ROUT01) and saves; within 30 seconds the route list of the web,
// /en/routes (USR-ROUT01), shows them in the new order. The api asks the web to revalidate its routes after the commit.
//
// Tagged @local: only the apps started here reach this api, and the test saves an order on it. It runs serially and puts
// the order of the seed back after each test, as the E2E of the web reads that order (apps/web/e2e/route-list.spec.ts):
// run it on its own, not next to those. The admin speaks English here, so the names of its rows are those of the cards
// of /en/routes.
//
// The files of e2e/ run one at a time (the project shared of playwright.config.ts): e2e/route-edit.spec.ts adds a route
// and saves the order too, and the api refuses an order whose routes differ from its own with 409 (PCAR-106). Earlier
// runs leave their routes, so the test counts only its own two routes, the first two of the seed: it finds their rows by
// the id in their link, never by a name another route may share, and reads on the web only the order of those two.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;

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

async function openRoutes(browser: Browser): Promise<Page> {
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
  await page.goto("/routes");
  await expect(rowNames(page).first()).toBeVisible();
  return page;
}

function rowNames(admin: Page) {
  return admin
    .getByRole("list", { name: "Route list" })
    .locator(":scope > li .rows__title");
}

/** One route of the test: its id, the one key of its row, and its name, that of its card on /en/routes. */
type OwnRoute = { id: string; name: string };

/** The ids of the rows of the Routes page, in order, from the link of each row to its form. */
async function rowIds(admin: Page): Promise<string[]> {
  const hrefs = await rowNames(admin).evaluateAll((links) =>
    links.map((link) => link.getAttribute("href") ?? ""),
  );
  return hrefs.map((href) => href.replace(/^\/routes\//, ""));
}

/** The row of the route `id`, by the link to its form. */
function rowOf(admin: Page, id: string) {
  return admin
    .getByRole("list", { name: "Route list" })
    .locator(":scope > li")
    .filter({ has: admin.locator(`a[href="/routes/${id}"]`) });
}

/** Whether `above` comes before `below` among the ids of the rows, both there. */
async function isAbove(admin: Page, above: OwnRoute, below: OwnRoute): Promise<boolean> {
  const ids = await rowIds(admin);
  expect(ids).toContain(above.id);
  expect(ids).toContain(below.id);
  return ids.indexOf(above.id) < ids.indexOf(below.id);
}

/** The names of the cards of /en/routes, in order. */
async function webOrder(web: Page): Promise<string[]> {
  return web
    .getByRole("list", { name: "Private car routes across Central Vietnam" })
    .getByRole("heading", { level: 2 })
    .allInnerTexts();
}

/** Whether the card of `above` comes before that of `below` on /en/routes, both there. */
async function isAboveOnWeb(web: Page, above: OwnRoute, below: OwnRoute): Promise<boolean> {
  const names = await webOrder(web);
  expect(names).toContain(above.name);
  expect(names).toContain(below.name);
  return names.indexOf(above.name) < names.indexOf(below.name);
}

/** Puts `above` back right before `below` with its Up button, then saves, unless it is above it already. */
async function putAbove(admin: Page, above: OwnRoute, below: OwnRoute): Promise<void> {
  await admin.reload();
  await expect(rowNames(admin).first()).toBeVisible();
  const up = rowOf(admin, above.id).getByRole("button", { name: / up$/ });
  while (!(await isAbove(admin, above, below))) await up.click();
  const save = admin.getByRole("button", { name: "Save order" });
  if (await save.isVisible()) {
    await save.click();
    await expect(save).toBeHidden();
  }
}

test.describe.configure({ mode: "serial" });

test.describe("the order of the routes through the admin and the web @local", () => {
  let admin: Page;
  let first: OwnRoute;
  let second: OwnRoute;

  test.beforeAll(async ({ browser }) => {
    admin = await openRoutes(browser);
    const [ids, names] = [await rowIds(admin), await rowNames(admin).allInnerTexts()];
    const [firstId, secondId] = ids;
    const [firstName, secondName] = names;
    if (!firstId || !secondId || !firstName || !secondName)
      throw new Error("The seed has fewer than two routes");
    first = { id: firstId, name: firstName };
    second = { id: secondId, name: secondName };
  });

  test.afterEach(async () => {
    // Back to the order of the seed for the two routes of the test, whatever a failed test left.
    await putAbove(admin, first, second);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC39 swapping the first two routes and saving shows the new order on the web within 30 seconds", async ({
    page,
  }) => {
    // Given the first two routes of the seed are in its order, on the admin as on the web.
    expect(await isAbove(admin, first, second)).toBe(true);
    await page.goto("/en/routes");
    expect(await isAboveOnWeb(page, first, second)).toBe(true);

    await rowOf(admin, first.id)
      .getByRole("button", { name: / down$/ })
      .click();
    await admin.getByRole("button", { name: "Save order" }).click();

    await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
      SAVED_AT,
    );
    expect(await isAbove(admin, second, first)).toBe(true);
    await expect(async () => {
      await page.goto("/en/routes");
      expect(await isAboveOnWeb(page, second, first)).toBe(true);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });
});
