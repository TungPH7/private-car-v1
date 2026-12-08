import { readFileSync } from "node:fs";

import { type Browser, expect, type Page } from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// The holiday theme through both apps (Story PCAR-38, plan of PCAR-8, Testing): the owner applies a theme on the
// Holiday theme page of the admin, signed in as the first admin of ADR-0001; the admin changes at once, and the web,
// opened anew or reloaded, shows it within 30 seconds, in light and in dark, with no build or deploy. The api asks the
// web to revalidate after the commit (Story 25). Tagged @local: only the apps started here reach this api, and the
// tests save a theme on it, so they end on Default, the theme of the seed. The `test` of the web answers the requests
// of its page to Google here, as every E2E of the web does (PCAR-43): the web has IDs of GA4 and Google Ads.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Đã lưu lúc \d{2}:\d{2} · web cập nhật sau vài giây$/;

type Holiday = "default" | "christmas";
const CARD_NAME: Record<Holiday, RegExp> = {
  default: /Mặc định/,
  christmas: /Giáng sinh/,
};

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
  await context.addInitScript(`localStorage.setItem('${LANGUAGE_KEY}', 'vi');`);
  const page = await context.newPage();
  // The sign-in of the E2E of the admin, as the admin of where it runs. A dynamic import: apps/admin is an ES module
  // package and this folder is not, so a static import would be a require() of ESM.
  const { signIn } = await import("../apps/admin/e2e/support/sign-in");
  await signIn(page, adminUrl);
  return page;
}

function themeCard(admin: Page, holiday: Holiday) {
  return admin
    .locator("label")
    .filter({ has: admin.getByRole("radio", { name: CARD_NAME[holiday] }) });
}

/** Applies `holiday` on the Holiday theme page, unless it is already in use. */
async function apply(admin: Page, holiday: Holiday): Promise<void> {
  if (
    (await themeCard(admin, holiday).getAttribute("class"))?.includes(
      "ptile--current",
    )
  )
    return;
  await themeCard(admin, holiday).click();
  await admin.getByRole("button", { name: "Áp dụng" }).click();
  await expect(themeCard(admin, holiday)).toHaveClass(/ptile--current/);
}

/** The web shows `holiday` within 30 seconds of the save, opened anew in light and reloaded in dark. */
async function expectWebTheme(web: Page, holiday: Holiday): Promise<void> {
  await web.emulateMedia({ colorScheme: "light" });
  await expect(async () => {
    await web.goto("/en");
    await expect(web.locator("html")).toHaveAttribute("data-holiday", holiday, {
      timeout: 1000,
    });
  }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
  await expect(web.locator("html")).toHaveAttribute("data-mode", "light");

  await web.emulateMedia({ colorScheme: "dark" });
  await web.reload();
  await expect(web.locator("html")).toHaveAttribute("data-holiday", holiday);
  await expect(web.locator("html")).toHaveAttribute("data-mode", "dark");
}

test.describe.configure({ mode: "serial" });

test.describe("the holiday theme through the admin and the web @local", () => {
  let admin: Page;

  test.beforeAll(async ({ browser }) => {
    admin = await openAdmin(browser);
  });

  test.afterAll(async () => {
    // Back to the theme of the seed, whatever a failed test left.
    await admin.reload();
    await apply(admin, "default");
    await admin.context().close();
  });

  test("AC22 applying Christmas shows the time of the save, changes the admin at once and the web within 30 seconds", async ({
    page,
  }) => {
    // Given the theme is Default.
    await apply(admin, "default");
    await admin.reload();
    await expect(admin.locator("html")).toHaveAttribute(
      "data-holiday",
      "default",
    );

    await themeCard(admin, "christmas").click();
    await admin.getByRole("button", { name: "Áp dụng" }).click();

    await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
      SAVED_AT,
    );
    await expect(admin.locator("html")).toHaveAttribute(
      "data-holiday",
      "christmas",
    );
    await expect(themeCard(admin, "christmas")).toHaveClass(/ptile--current/);
    await expect(themeCard(admin, "christmas")).toContainText("Đang dùng");
    await expectWebTheme(page, "christmas");
  });

  test("AC23 applying Default brings the admin and the web back to Default within 30 seconds", async ({
    page,
  }) => {
    // Given the theme is Christmas.
    await apply(admin, "christmas");
    await admin.reload();
    await expect(admin.locator("html")).toHaveAttribute(
      "data-holiday",
      "christmas",
    );

    await themeCard(admin, "default").click();
    await admin.getByRole("button", { name: "Áp dụng" }).click();

    await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
      SAVED_AT,
    );
    await expect(admin.locator("html")).toHaveAttribute(
      "data-holiday",
      "default",
    );
    await expect(themeCard(admin, "default")).toHaveClass(/ptile--current/);
    await expectWebTheme(page, "default");
  });
});
