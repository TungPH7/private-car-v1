import { readFileSync } from "node:fs";

import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
} from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// Epic PCAR-52. A route added and edited in the admin, seen on the web (Story PCAR-91; AC40, AC42 and AC43 of
// docs/specs/PCAR-52/spec.md): the owner adds a route on its form (ADM-ROUT02), hidden, then shows it; within 30 seconds
// its page, the route list, the footer and the suggestions of the message bar have it. A new 7-seat price shows on its
// card, its price block and its "from" price; hiding it takes it off every place of the web, and back again at the same
// URL; a translation back to Draft takes only its language off. The api asks the web to revalidate its routes after
// each commit, with no build.
//
// Tagged @local: only the apps started here reach this api, and the tests save on it. The route is the test's own, from
// Da Nang of the seed to a place the test adds, each with a name and a slug of its own: the admin deletes no route, so
// each run adds one, left hidden at the end, and its place, which no other test reads (e2e/place-name.spec.ts counts
// the routes that use Marble Mountains of the seed). The tests run serially, on the route the first one adds. The
// footer lists the first 5 visible routes, so a test moves the route to the top of the Routes page for it, and
// afterEach puts it back at the bottom, where the order of the seed is again what the other E2E read
// (apps/web/e2e/route-list.spec.ts, e2e/route-order.spec.ts): run this file on its own, not next to those. The project
// shared of playwright.config.ts runs the files of e2e/ one at a time, so a full run keeps it away from the second
// (PCAR-106). The admin speaks English here.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;
const STAMP = String(Date.now());
const ORIGIN = "Da Nang";
/** The place the test adds, the destination of its route, with this name in each of its 6 languages. */
const DESTINATION = `E2E Place ${STAMP}`;
/** The tabs of the 6 languages of a form of the admin, each named in its own language. */
const LANGUAGE_TABS = [
  "English",
  "Tiếng Việt",
  "한국어",
  "中文",
  "日本語",
  "Français",
] as const;
/** A route of the seed from the same origin, whose page lists the other routes from Da Nang (USR-ROUT02.18). */
const SIBLING_PAGE = "/en/routes/da-nang-to-hoi-an";
const ROUTE = {
  en: {
    slug: `e2e-da-nang-to-place-${STAMP}`,
    name: `E2E Da Nang to a place ${STAMP}`,
  },
  vi: {
    slug: `e2e-da-nang-di-dia-diem-${STAMP}`,
    name: `E2E Đà Nẵng đi địa điểm ${STAMP}`,
  },
} as const;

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

/** The "from" price at the top of the route page: the line right after the name of the route. */
function fromPrice(web: Page) {
  return web
    .getByRole("heading", { level: 1 })
    .locator("xpath=following-sibling::p[1]");
}

async function saveForm(admin: Page): Promise<void> {
  await admin.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
    SAVED_AT,
  );
}

/** Adds the place of the test, the destination of its route, with its name in each language. */
async function addDestination(admin: Page): Promise<void> {
  await admin.goto("/places/new");
  for (const language of LANGUAGE_TABS) {
    await admin.getByRole("tab", { name: new RegExp(`^${language}`) }).click();
    await panel(admin)
      .getByRole("textbox", { name: "Place name" })
      .fill(DESTINATION);
  }
  await saveForm(admin);
  await expect(admin).toHaveURL(/\/places\/[0-9a-f-]{36}$/);
}

/** Opens the form of the route `id` afresh, at the version the api has now. */
async function openRoute(admin: Page, id: string): Promise<void> {
  await admin.goto(`/routes/${id}`);
  await expect(admin.getByRole("heading", { level: 1 })).toHaveText(
    `Edit route: ${ORIGIN} → ${DESTINATION}`,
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
    .getByRole("textbox", { name: "Route name (the H1 of the page)" })
    .fill(translation.name);
  await panel(admin)
    .getByRole("textbox", { name: "Title (shown on Google)" })
    .fill(`${translation.name} by car`);
  await panel(admin)
    .getByRole("textbox", { name: "Meta description" })
    .fill(`${translation.name}: a test route of the E2E, about 20 minutes.`);
}

async function setVisible(admin: Page, id: string, visible: boolean) {
  await openRoute(admin, id);
  const toggle = admin.getByRole("switch", { name: "Visible on the web" });
  if ((await toggle.getAttribute("aria-checked")) !== String(visible))
    await toggle.click();
  await saveForm(admin);
}

/** The row of the route `id` on the Routes page; another run's route has the same name, not the same link. */
function routeRow(admin: Page, id: string) {
  return admin
    .getByRole("list", { name: "Route list" })
    .locator(":scope > li")
    .filter({ has: admin.locator(`a[href="/routes/${id}"]`) });
}

/** Moves the route `id` to the top or the bottom of the Routes page with Up or Down, then saves the order. */
async function moveRoute(admin: Page, id: string, to: "top" | "bottom") {
  await admin.goto("/routes");
  const button = routeRow(admin, id).getByRole("button", {
    name: to === "top" ? / up$/ : / down$/,
  });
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

/** The places the message bar of /en suggests, from the HTML of the server (USR-HOME01.23). */
async function suggestedPlaces(request: APIRequestContext): Promise<string[]> {
  const html = await (await request.get("/en")).text();
  return [...html.matchAll(/<option value="([^"]*)">/g)].map(
    ([, value = ""]) => value,
  );
}

function popularRoutes(web: Page) {
  return web
    .getByRole("contentinfo")
    .getByRole("navigation", { name: "Popular routes" });
}

/** The card of the route on /en/routes, by its link: the card is named by its places, "Da Nang → E2E Place …". */
function routeCard(web: Page) {
  return web
    .locator(".ld-route-card")
    .filter({ has: web.locator(`a[href="${ROUTE_PAGE}"]`) });
}

function moreRoutes(web: Page) {
  return web.getByRole("region", {
    name: `More routes from ${ORIGIN}`,
    exact: true,
  });
}

const ROUTE_PAGE = `/en/routes/${ROUTE.en.slug}`;
const ROUTE_PAGE_VI = `/vi/routes/${ROUTE.vi.slug}`;

test.describe.configure({ mode: "serial" });

test.describe("a route added and edited in the admin, on the web @local", () => {
  test.describe.configure({ timeout: 180_000 });
  let admin: Page;
  let routeId = "";

  test.beforeAll(async ({ browser }) => {
    admin = await openAdmin(browser);
    await addDestination(admin);
  });

  test.afterEach(async () => {
    // Back to the order of the seed for the web: the route of the test last, where a new route goes.
    if (routeId !== "") await moveRoute(admin, routeId, "bottom");
  });

  test.afterAll(async () => {
    // The admin deletes no route: the route of the test stays, hidden, off the web.
    if (routeId !== "") await setVisible(admin, routeId, false);
    await admin.context().close();
  });

  test("AC40 a new route saved hidden, then shown, has its page, a card, a footer link and its places suggested within 30 seconds", async ({
    page,
    request,
  }) => {
    await admin.goto("/routes");
    await admin.getByRole("link", { name: "Add route" }).click();
    await expect(admin.getByRole("heading", { level: 1 })).toHaveText(
      "Add route",
    );
    await admin
      .getByRole("combobox", { name: "Origin" })
      .selectOption({ label: ORIGIN });
    await admin
      .getByRole("combobox", { name: "Destination" })
      .selectOption({ label: DESTINATION });
    await admin.getByRole("textbox", { name: "Distance, km" }).fill("9");
    await admin.getByRole("textbox", { name: "Duration, min" }).fill("20");
    await admin
      .getByRole("textbox", { name: "Price of the 7-seat car, dong" })
      .fill("400000");
    await publish(admin, ROUTE.en);

    await saveForm(admin);

    // Saved hidden (AC40), at its own URL.
    await expect(admin).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
    routeId = new URL(admin.url()).pathname.split("/").at(-1) ?? "";
    await expect(
      admin.getByRole("switch", { name: "Visible on the web" }),
    ).toHaveAttribute("aria-checked", "false");
    expect(await statusOf(request, ROUTE_PAGE)).toBe(404);

    await setVisible(admin, routeId, true);
    await moveRoute(admin, routeId, "top");

    await expect(async () => {
      const response = await page.goto(ROUTE_PAGE);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        ROUTE.en.name,
        { timeout: 1000 },
      );
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await page.goto("/en/routes");
    await expect(routeCard(page)).toHaveCount(1);
    await expect(routeCard(page).getByRole("heading", { level: 2 })).toHaveText(
      `${ORIGIN} → ${DESTINATION}`,
    );
    await page.goto("/en");
    await expect(
      popularRoutes(page).getByRole("link", {
        name: `${ORIGIN} to ${DESTINATION}`,
      }),
    ).toHaveAttribute("href", ROUTE_PAGE);
    expect(await suggestedPlaces(request)).toContain(DESTINATION);
  });

  test("AC42 a new 7-seat price shows on the card, in the price block and as the from price within 30 seconds", async ({
    page,
  }) => {
    // Given the route shows 400,000 VND on the web.
    await page.goto(ROUTE_PAGE);
    await expect(fromPrice(page)).toContainText("400,000 VND");
    await openRoute(admin, routeId);

    await admin
      .getByRole("textbox", { name: "Price of the 7-seat car, dong" })
      .fill("450.000");
    await saveForm(admin);

    await expect(async () => {
      await page.goto(ROUTE_PAGE);
      await expect(fromPrice(page)).toContainText("450,000 VND", {
        timeout: 1000,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await expect(
      page.getByRole("region", {
        name: `Prices: ${ORIGIN} to ${DESTINATION}`,
      }),
    ).toContainText("450,000 VND");
    await page.goto("/en/routes");
    await expect(routeCard(page)).toContainText("450,000 VND");
  });

  test("AC43 hiding the route takes it off the web within 30 seconds, and showing it again brings it back at the same URL", async ({
    page,
    request,
  }) => {
    // Given the route is visible, first on the Routes page, so in the footer too.
    await moveRoute(admin, routeId, "top");
    await expect(async () => {
      await page.goto(SIBLING_PAGE);
      await expect(
        moreRoutes(page).getByRole("link", { name: new RegExp(DESTINATION) }),
      ).toHaveCount(1, { timeout: 1000 });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

    await setVisible(admin, routeId, false);

    await expect(async () => {
      expect(await statusOf(request, ROUTE_PAGE)).toBe(404);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await page.goto("/en/routes");
    await expect(routeCard(page)).toHaveCount(0);
    await page.goto(SIBLING_PAGE);
    await expect(
      moreRoutes(page).getByRole("link", { name: new RegExp(DESTINATION) }),
    ).toHaveCount(0);
    await expect(
      popularRoutes(page).getByRole("link", {
        name: `${ORIGIN} to ${DESTINATION}`,
      }),
    ).toHaveCount(0);
    expect(await suggestedPlaces(request)).not.toContain(DESTINATION);
    expect(await sitemapHas(request, ROUTE_PAGE)).toBe(false);

    await setVisible(admin, routeId, true);

    await expect(async () => {
      expect(await statusOf(request, ROUTE_PAGE)).toBe(200);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    expect(await sitemapHas(request, ROUTE_PAGE)).toBe(true);
    await page.goto("/en");
    await expect(
      popularRoutes(page).getByRole("link", {
        name: `${ORIGIN} to ${DESTINATION}`,
      }),
    ).toHaveAttribute("href", ROUTE_PAGE);
  });

  test("AC43 a translation back to Draft takes only its language off the web within 30 seconds", async ({
    request,
  }) => {
    // Given the route is visible in English and in Vietnamese.
    await openRoute(admin, routeId);
    await admin.getByRole("tab", { name: /^Tiếng Việt/ }).click();
    await publish(admin, ROUTE.vi);
    await saveForm(admin);
    await expect(async () => {
      expect(await statusOf(request, ROUTE_PAGE_VI)).toBe(200);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

    await admin.getByRole("tab", { name: /^English/ }).click();
    await panel(admin).getByRole("button", { name: "Draft" }).click();
    await saveForm(admin);

    await expect(async () => {
      expect(await statusOf(request, ROUTE_PAGE)).toBe(404);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    expect(await statusOf(request, ROUTE_PAGE_VI)).toBe(200);
    expect(await sitemapHas(request, ROUTE_PAGE)).toBe(false);
    expect(await sitemapHas(request, ROUTE_PAGE_VI)).toBe(true);
  });
});
