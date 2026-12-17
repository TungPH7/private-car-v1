import { readFileSync } from "node:fs";

import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
} from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// Epic PCAR-52. A new slug saved in the admin, seen on the web (Story PCAR-94; AC30 and NFR18 of
// docs/specs/PCAR-52/spec.md): the owner changes the en slug of a published route on its form (ADM-ROUT02.18) and
// saves; within 30 seconds the old URL answers 308 to the new one, an older slug of the same route goes there in one
// step too, and the sitemap lists only the new slug. The api records the old slug in the save and asks the web to
// revalidate its routes after the commit; the web turns the slug in use that the api gives for an old slug into a 308.
//
// Tagged @local: only the apps started here reach this api, and the test saves on it. It changes the slug of Da Nang →
// Hoi An of the seed, whose old en slug danang-to-hoi-an the seed keeps, to a slug of its own that nothing else uses,
// and afterEach puts the slug of the seed back, waiting until the web serves it again: the E2E of the web read that
// route at that URL (apps/web/e2e/route-page-seo.spec.ts), so run this file on its own, not next to those. Putting it
// back leaves the slug of the test as an old slug of the route, which the next run takes again. The admin speaks
// English here.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;
const REDIRECT_NOTE =
  "Change the slug and the old URL moves to the new one by itself.";
/** Da Nang → Hoi An of the seed (apps/api/src/main/resources/db/seed/dev/R__seed_dev_routes.sql). */
const SEED_ROUTE_ID = "01970000-0000-7000-8000-000000000201";
const SLUG = "da-nang-to-hoi-an";
/** The old en slug of that route in the seed. */
const SEED_OLD_SLUG = "danang-to-hoi-an";
/** The slug of the test, the new slug of AC30. */
const NEW_SLUG = "da-nang-to-hoi-an-private-car";

const PAGE = `/en/routes/${SLUG}`;
const NEW_PAGE = `/en/routes/${NEW_SLUG}`;
const SEED_OLD_PAGE = `/en/routes/${SEED_OLD_SLUG}`;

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

/** The Slug field of the English tab of the form of the seed route, opened afresh at the version the api has now. */
async function englishSlug(admin: Page) {
  await admin.goto(`/routes/${SEED_ROUTE_ID}`);
  await expect(admin.getByRole("heading", { level: 1 })).toHaveText(
    /^Edit route: /,
  );
  await admin.getByRole("tab", { name: /^English/ }).click();
  return admin.getByRole("tabpanel").getByRole("textbox", { name: "Slug" });
}

async function saveForm(admin: Page): Promise<void> {
  await admin.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
    SAVED_AT,
  );
}

/** Gives the seed route its en slug again, if it has another, and waits until the web serves its page there. */
async function putTheSeedSlugBack(admin: Page, request: APIRequestContext) {
  const slug = await englishSlug(admin);
  if ((await slug.inputValue()) !== SLUG) {
    await slug.fill(SLUG);
    await saveForm(admin);
  }
  await expect(async () => {
    expect(await statusOf(request, PAGE)).toBe(200);
  }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
}

/** The status of a page of the web, as a guest gets it, and where a redirect sends it. */
async function answerOf(
  request: APIRequestContext,
  path: string,
  baseURL: string | undefined,
): Promise<{ status: number; location: string | null }> {
  const response = await request.get(path, { maxRedirects: 0 });
  const location = response.headers()["location"];
  return {
    status: response.status(),
    location:
      location === undefined ? null : new URL(location, baseURL).pathname,
  };
}

async function statusOf(request: APIRequestContext, path: string) {
  return (await request.get(path, { maxRedirects: 0 })).status();
}

/** The paths of the pages of the routes that `/sitemap.xml` lists. */
async function sitemapRoutePaths(request: APIRequestContext) {
  const xml = await (await request.get("/sitemap.xml")).text();
  return [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)]
    .map(([, url = ""]) => new URL(url).pathname)
    .filter((path) => path.startsWith("/en/routes/"));
}

test.describe.configure({ mode: "serial" });

test.describe("a slug changed in the admin, on the web @local", () => {
  test.describe.configure({ timeout: 180_000 });
  let admin: Page;

  test.beforeAll(async ({ browser }) => {
    admin = await openAdmin(browser);
  });

  test.afterEach(async ({ request }) => {
    await putTheSeedSlugBack(admin, request);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC30 a new slug of the published en translation makes the old URL answer 308 to the new one, and the sitemap list only the new one, within 30 seconds", async ({
    request,
    baseURL,
  }) => {
    // Given the en translation is published at da-nang-to-hoi-an.
    await putTheSeedSlugBack(admin, request);
    const slug = await englishSlug(admin);
    await expect(slug).toHaveValue(SLUG);

    await slug.fill(NEW_SLUG);
    await expect(admin.getByRole("tabpanel")).toContainText(REDIRECT_NOTE);
    await saveForm(admin);

    await expect(async () => {
      expect(await answerOf(request, PAGE, baseURL)).toEqual({
        status: 308,
        location: NEW_PAGE,
      });
      expect(await statusOf(request, NEW_PAGE)).toBe(200);
      const paths = await sitemapRoutePaths(request);
      expect(paths).toContain(NEW_PAGE);
      expect(paths).not.toContain(PAGE);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    // NFR18: an older slug of the route goes to the slug in use in one step, not through the slug before it.
    expect(await answerOf(request, SEED_OLD_PAGE, baseURL)).toEqual({
      status: 308,
      location: NEW_PAGE,
    });
    expect(await sitemapRoutePaths(request)).not.toContain(SEED_OLD_PAGE);
  });
});
