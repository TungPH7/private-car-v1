import { readFileSync } from "node:fs";

import { expect, type Locator } from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// Epic PCAR-140, Story PCAR-144 (AC4 of docs/specs/PCAR-140/spec.md): the web writes its prices with "VND", and the
// admin, with a format and a design system of its own, keeps "₫". One route of the seed, Huế → Hội An, on the route list
// of both apps. The rest of the prices of the web is apps/web/e2e/vnd-prices.spec.ts, on a stub api.
//
// Tagged @local: it needs the admin of the api with the data of the dev profile. It only reads.

const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret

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

/** The text of an element, every space a plain one. */
async function plainText(element: Locator): Promise<string> {
  return ((await element.textContent()) ?? "").replace(/\s/g, " ");
}

test("AC4 the route list of the admin keeps ₫ for the price the web writes with VND @local", async ({
  page,
  browser,
}) => {
  const adminUrl = localAdminUrl();
  const context = await browser.newContext({
    baseURL: adminUrl,
    viewport: { width: 1440, height: 900 },
  });
  try {
    await context.addInitScript(
      `localStorage.setItem('${LANGUAGE_KEY}', 'vi');`,
    );
    const admin = await context.newPage();
    // A dynamic import: apps/admin is an ES module package and this folder is not.
    const { signIn } = await import("../apps/admin/e2e/support/sign-in");
    await signIn(admin, adminUrl);
    await admin.goto("/routes");
    const row = admin
      .getByRole("list", { name: "Danh sách tuyến" })
      .locator(":scope > li")
      .filter({ hasText: "Huế → Hội An" });
    await expect(row).toHaveCount(1);

    const text = await plainText(row);
    expect(text).toContain("1.200.000 ₫");
    expect(text).toContain("1.500.000 ₫");
    expect(text).not.toContain("VND");
  } finally {
    await context.close();
  }

  await page.goto("/vi/routes");
  const card = page.locator(".ld-route-card", {
    has: page.getByRole("heading", { name: "Huế → Hội An", exact: true }),
  });
  const text = await plainText(card);
  expect(text).toContain("1.200.000 VND");
  expect(text).toContain("1.500.000 VND");
  expect(text).not.toContain("₫");
});
