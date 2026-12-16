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

/** The names of the cards of /en/routes, in order. */
async function webOrder(web: Page): Promise<string[]> {
  return web
    .getByRole("list", { name: "Private car routes across Central Vietnam" })
    .getByRole("heading", { level: 2 })
    .allInnerTexts();
}

/** Puts the rows of the admin in the order of `names` with Up, then saves, unless they are in it already. */
async function putInOrder(admin: Page, names: readonly string[]): Promise<void> {
  await admin.reload();
  await expect(rowNames(admin).first()).toBeVisible();
  for (const [target, name] of names.entries()) {
    let at = (await rowNames(admin).allInnerTexts()).indexOf(name);
    while (at > target) {
      await admin
        .getByRole("button", { name: `Move the route ${name} up` })
        .click();
      at -= 1;
    }
  }
  const save = admin.getByRole("button", { name: "Save order" });
  if (await save.isVisible()) {
    await save.click();
    await expect(save).toBeHidden();
  }
  await expect(rowNames(admin)).toHaveText([...names]);
}

test.describe.configure({ mode: "serial" });

test.describe("the order of the routes through the admin and the web @local", () => {
  let admin: Page;
  let seedOrder: string[];

  test.beforeAll(async ({ browser }) => {
    admin = await openRoutes(browser);
    seedOrder = await rowNames(admin).allInnerTexts();
  });

  test.afterEach(async () => {
    // Back to the order of the seed, whatever a failed test left.
    await putInOrder(admin, seedOrder);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC39 swapping the first two routes and saving shows the new order on the web within 30 seconds", async ({
    page,
  }) => {
    // Given the routes are in the order of the seed, as on the web.
    const [first, second, ...rest] = seedOrder;
    if (first === undefined || second === undefined)
      throw new Error("The seed has fewer than two routes");
    await page.goto("/en/routes");
    const visibleOnWeb = await webOrder(page);
    expect(visibleOnWeb.slice(0, 2)).toEqual([first, second]);

    await admin
      .getByRole("button", { name: `Move the route ${first} down` })
      .click();
    await admin.getByRole("button", { name: "Save order" }).click();

    await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
      SAVED_AT,
    );
    await expect(rowNames(admin)).toHaveText([second, first, ...rest]);
    await expect(async () => {
      await page.goto("/en/routes");
      expect((await webOrder(page)).slice(0, 2)).toEqual([second, first]);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });
});
