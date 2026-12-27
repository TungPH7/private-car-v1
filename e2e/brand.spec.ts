import { readFileSync } from "node:fs";

import {
  type APIRequestContext,
  type Browser,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";
import {
  graphOf,
  headOf,
  htmlOf,
  metaContents,
  nodeOf,
  titlesOf,
} from "../apps/web/e2e/support/html";
import { cutTexts, smallTargets } from "../apps/web/e2e/support/page-checks";

// The brand through both apps (Story PCAR-164, AC26, AC27 and AC30 of docs/specs/PCAR-152/spec.md): the owner changes
// the brand name or the contact email in the admin (ADM-SET04) and saves; within 30 seconds every page of the web has
// the new name, and the Contact page the new email. The api asks the web to revalidate the settings after the commit.
//
// Tagged @local: only the apps started here reach this api, and the test saves the brand on it. It runs serially and puts
// the name and the email back after each test, then waits for the web to have them, as the E2E of the web reads them:
// run it on its own, not next to those. The admin speaks Vietnamese, as its owner does.

const WEB_DEADLINE_MS = 30_000;
const FIRST_VISIT_MS = 20_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const NAME = "Tên thương hiệu";
const EMAIL = "Email liên hệ";
const NEW_NAME = "Night Lantern Hoi An";
const NEW_EMAIL = "hello@nightlantern.test";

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
    viewport: DESKTOP,
  });
  await context.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
  const page = await context.newPage();
  // The sign-in of the E2E of the admin, as the admin of where it runs. A dynamic import: apps/admin is an ES module
  // package and this folder is not, so a static import would be a require() of ESM.
  const { signIn } = await import("../apps/admin/e2e/support/sign-in");
  await signIn(page, adminUrl);
  return page;
}

function field(admin: Page, name: string): Locator {
  return admin.getByRole("textbox", { name, exact: true });
}

async function openForm(admin: Page): Promise<void> {
  await admin.goto("/settings/brand");
  await expect(field(admin, NAME)).toBeVisible({ timeout: FIRST_VISIT_MS });
}

/** Saves, and waits for the time of the save in the save bar and in the top bar (ADM-SET04.6). */
async function save(admin: Page): Promise<void> {
  const saved = admin.waitForResponse(
    (response) => response.request().method() === "PUT",
  );
  await admin.getByRole("button", { name: "Lưu", exact: true }).click();
  expect((await saved).status()).toBe(200);
  const status = admin.getByRole("status").filter({ visible: true });
  await expect(
    status.filter({ hasText: /^Đã lưu lúc \d{2}:\d{2}$/ }),
  ).toHaveCount(1);
  await expect(
    status.filter({
      hasText: /^Đã lưu lúc \d{2}:\d{2} · web cập nhật sau vài giây$/,
    }),
  ).toHaveCount(1);
}

/** Every place of the home page, in the HTML the server sends, that names the brand (AC26). */
async function brandOnTheWeb(request: APIRequestContext, name: string) {
  const { html } = await htmlOf(request, "/en");
  const head = headOf(html);
  const graph = graphOf(html);
  return {
    title: (titlesOf(head)[0] ?? "").includes(name),
    siteName: metaContents(head, "og:site_name"),
    imageAlt: metaContents(head, "og:image:alt").every((alt) =>
      alt.includes(name),
    ),
    organization: nodeOf(graph, "Organization")?.["name"],
    webSite: nodeOf(graph, "WebSite")?.["name"],
  };
}

const named = (name: string) => ({
  title: true,
  siteName: [name],
  imageAlt: true,
  organization: name,
  webSite: name,
});

/** The lead of the About page, which its text writes as "{brand} gives you …". */
function aboutLead(page: Page, name: string): Locator {
  return page.locator("main").getByText(`${name} gives you local drivers`);
}

function overflows(admin: Page): Promise<boolean> {
  return admin.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
}

/**
 * The texts that do not read whole, at the foot of the page: the save bar is at its own place there, not over the fields
 * that scroll under it. The sentences for a screen reader alone, in the place of the preview and with the counter, are
 * hidden from the eye on purpose.
 */
async function textsCut(admin: Page) {
  await admin.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  return (await cutTexts(admin)).filter(
    ({ by }) => !by.endsWith(".visually-hidden"),
  );
}

/** The controls smaller than 44 px, but for the devtools that only the dev server has. */
async function smallControls(admin: Page) {
  return (await smallTargets(admin)).filter(
    ({ name }) => name !== "Open Tanstack query devtools",
  );
}

test.describe.configure({ mode: "serial" });

test.describe("the brand through the admin and the web @local", () => {
  test.describe.configure({ timeout: 180_000 });

  let admin: Page;
  /** The name and the email the tests found, to put back after each of them. */
  let found: { name: string; email: string };

  test.beforeAll(async ({ browser }) => {
    admin = await openAdmin(browser);
    await openForm(admin);
    found = {
      name: await field(admin, NAME).inputValue(),
      email: await field(admin, EMAIL).inputValue(),
    };
    expect(found.name).not.toBe("");
    expect(found.email).not.toBe("");
  });

  test.afterEach(async ({ request }) => {
    await admin.setViewportSize(DESKTOP);
    // Back to the brand the tests found, whatever a failed test left.
    await openForm(admin);
    const name = await field(admin, NAME).inputValue();
    const email = await field(admin, EMAIL).inputValue();
    if (name === found.name && email === found.email) return;
    await field(admin, NAME).fill(found.name);
    await field(admin, EMAIL).fill(found.email);
    await save(admin);
    await expect(async () => {
      expect(await brandOnTheWeb(request, found.name)).toEqual(
        named(found.name),
      );
      const { html } = await htmlOf(request, "/en/contact");
      expect(html).toContain(`mailto:${found.email}`);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC26 a new brand name shows in the header, the footer, the title, Open Graph, JSON-LD, the About page and the opening message within 30 seconds", async ({
    page,
    request,
  }) => {
    // Given the brand in use, on the pages the dev server builds at their first visit.
    await page.goto("/en/about", { timeout: 60_000 });
    await expect(aboutLead(page, found.name)).toBeVisible();
    expect(await brandOnTheWeb(request, found.name)).toEqual(named(found.name));

    await field(admin, NAME).fill(NEW_NAME);
    await expect(admin.getByText("Có thay đổi chưa lưu")).toBeVisible();
    await save(admin);

    // The wordmark of the admin takes the name at once.
    await expect(
      admin.locator(".side__brand-name").filter({ visible: true }),
    ).toHaveText(NEW_NAME);
    await expect(async () => {
      expect(await brandOnTheWeb(request, NEW_NAME)).toEqual(named(NEW_NAME));
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await page.goto("/en");
    // The header, and the menu of a phone in it.
    await expect(page.locator("header a.ld-wordmark")).toHaveText([
      NEW_NAME,
      NEW_NAME,
    ]);
    const footer = page.locator("footer");
    await expect(footer.locator("a.ld-wordmark")).toHaveText(NEW_NAME);
    await expect(
      footer.getByText(`© ${new Date().getFullYear()} ${NEW_NAME}`),
    ).toBeVisible();
    // The message each chat app opens with, as the link of WhatsApp in the footer carries it.
    const chat = await footer
      .locator('a[href^="https://wa.me/"]')
      .getAttribute("href");
    expect(new URL(chat ?? "").searchParams.get("text")).toContain(NEW_NAME);
    await expect(page.getByText(found.name)).toHaveCount(0);
    // A text the owner wrote with {brand} (PCAR-158).
    await page.goto("/en/about");
    await expect(aboutLead(page, NEW_NAME)).toBeVisible();
    await expect(page.locator("main")).not.toContainText(found.name);
  });

  test("AC26 the Contact page follows the email, and has none once it is taken away", async ({
    page,
  }) => {
    const mail = page.locator('main a[href^="mailto:"]');
    await page.goto("/en/contact", { timeout: 60_000 });
    await expect(mail).toHaveText(found.email);

    await field(admin, EMAIL).fill(NEW_EMAIL);
    await save(admin);
    await expect(async () => {
      await page.goto("/en/contact");
      await expect(mail).toHaveAttribute("href", `mailto:${NEW_EMAIL}`, {
        timeout: 1000,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

    await field(admin, EMAIL).fill("");
    await save(admin);
    await expect(async () => {
      await page.goto("/en/contact");
      await expect(
        page.getByRole("region", { name: "Address and hours" }),
      ).toBeVisible({ timeout: 1000 });
      await expect(mail).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await expect(
      page.locator("main").getByText("Email", { exact: true }),
    ).toHaveCount(0);
  });

  for (const width of [390, 768, 320]) {
    test(`AC27 the form fits ${width} px, with no cut text, for the brand in use, a long name and its errors`, async () => {
      await admin.setViewportSize({ width, height: 844 });
      await openForm(admin);
      const fits = async () => {
        expect(await overflows(admin)).toBe(false);
        expect(await textsCut(admin)).toEqual([]);
        if (width === 390) expect(await smallControls(admin)).toEqual([]);
      };

      await fits();
      for (const name of ["Lantern ".repeat(7).trim(), "W".repeat(60)]) {
        await field(admin, NAME).fill(name);
        await fits();
      }
      await field(admin, NAME).fill("");
      await field(admin, EMAIL).fill("hello@");
      await admin.getByRole("button", { name: "Lưu", exact: true }).click();
      await expect(admin.getByRole("alert")).toContainText(
        "Có 2 lỗi, chưa lưu.",
      );
      await fits();
      await admin.getByRole("button", { name: "Hủy thay đổi" }).click();
    });
  }

  test("AC30 the web keeps its brand when a save has no account of the admin", async ({
    request,
  }) => {
    const answer = await request.put(
      `${localAdminUrl()}/api/v1/admin/brand`,
      { data: { brandName: "Refused", email: null, version: 0 } },
    );

    expect(answer.status()).toBe(401);
    await openForm(admin);
    await expect(field(admin, NAME)).toHaveValue(found.name);
    expect(await brandOnTheWeb(request, found.name)).toEqual(named(found.name));
  });
});
