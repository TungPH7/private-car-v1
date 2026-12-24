import { readFileSync } from "node:fs";

import {
  type Browser,
  expect,
  type Locator,
  type Page,
  type Request,
} from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";

// The packages of the hourly car hire through both apps (Story PCAR-130, AC19 of docs/specs/PCAR-104/spec.md): the owner
// adds, moves and removes a package on the Hourly car hire page of the admin (ADM-TRIP03) and saves; within 30 seconds
// /{locale}/hourly-car-hire of the web (USR-TRIP03) follows it. A save with a wrong field says so at the field, and
// nothing is saved. The api asks the web to revalidate its packages after the commit.
//
// Tagged @local: only the apps started here reach this api, and the test saves packages on it. It runs serially and puts
// the packages back after each test, as the E2E of the web reads them (apps/web/e2e/hourly-car-hire.spec.ts): run it on
// its own, not next to those. The admin speaks Vietnamese, as its owner does.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Đã lưu lúc \d{2}:\d{2} · web cập nhật sau vài giây$/;
const LOCALES = ["en", "vi", "ko", "zh", "ja", "fr"] as const;
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

/** A package as its block shows it: hours, km, then the three prices of the 4-seat car and those of the 7-seat car. */
type PackageTexts = string[];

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

async function openPackages(browser: Browser): Promise<Page> {
  const adminUrl = localAdminUrl();
  const context = await browser.newContext({
    baseURL: adminUrl,
    viewport: DESKTOP,
  });
  await context.addInitScript(
    `localStorage.setItem('${LANGUAGE_KEY}', 'vi');`,
  );
  const page = await context.newPage();
  // The sign-in of the E2E of the admin, as the admin of where it runs. A dynamic import: apps/admin is an ES module
  // package and this folder is not, so a static import would be a require() of ESM.
  const { signIn } = await import("../apps/admin/e2e/support/sign-in");
  await signIn(page, adminUrl);
  await page.goto("/hourly-car-hire");
  await expect(addButton(page)).toBeVisible();
  return page;
}

function addButton(admin: Page): Locator {
  return admin.getByRole("button", { name: "Thêm gói" });
}

function saveButton(admin: Page): Locator {
  return admin.getByRole("button", { name: "Lưu", exact: true });
}

function blocks(admin: Page): Locator {
  return admin.getByRole("list", { name: "Các gói" }).locator(":scope > li");
}

/** What every package of the form shows, in order. */
function adminPackages(admin: Page): Promise<PackageTexts[]> {
  return blocks(admin).evaluateAll((items) =>
    items.map((item) =>
      Array.from(item.querySelectorAll("input"), (input) => input.value),
    ),
  );
}

/** Adds a package at the end and types its fields. */
async function addPackage(admin: Page, texts: PackageTexts): Promise<void> {
  await addButton(admin).click();
  const fields = blocks(admin).last().getByRole("textbox");
  await expect(fields.first()).toBeFocused();
  for (const [index, text] of texts.entries())
    await fields.nth(index).fill(text);
}

/** Saves, and waits for the time of the save: in the top bar on a desktop, under Save on a phone (ADM-TRIP03.2). */
async function save(admin: Page): Promise<void> {
  const saved = admin.waitForResponse(
    (response) => response.request().method() === "PUT",
  );
  await saveButton(admin).click();
  expect((await saved).status()).toBe(200);
  await expect(
    admin.getByRole("status").filter({ hasText: SAVED_AT, visible: true }),
  ).toHaveCount(1);
}

/** Puts the packages back as they were, unless they are so already. */
async function restore(admin: Page, packages: PackageTexts[]): Promise<void> {
  await admin.setViewportSize(DESKTOP);
  await admin.reload();
  await expect(addButton(admin)).toBeVisible();
  if (JSON.stringify(await adminPackages(admin)) === JSON.stringify(packages))
    return;
  while ((await blocks(admin).count()) > 0)
    await blocks(admin)
      .first()
      .getByRole("button", { name: /^Bỏ gói / })
      .click();
  for (const texts of packages) await addPackage(admin, texts);
  await save(admin);
}

/** The cards of the web in a language: the name of each package, and the digits of the price of each of its cars. */
async function webPackages(
  web: Page,
  locale: string,
): Promise<{ name: string; prices: string[] }[]> {
  await web.goto(`/${locale}/hourly-car-hire`);
  return web.locator(".ld-package").evaluateAll((cards) =>
    cards.map((card) => ({
      name: card.querySelector("h3")?.textContent ?? "",
      prices: Array.from(
        card.querySelectorAll(".ld-price-card__vnd"),
        (price) => (price.textContent ?? "").replace(/\D/g, ""),
      ),
    })),
  );
}

async function webNames(web: Page): Promise<string[]> {
  return (await webPackages(web, "en")).map(({ name }) => name);
}

test.describe.configure({ mode: "serial" });

test.describe("the hourly packages through the admin and the web @local", () => {
  test.describe.configure({ timeout: 120_000 });

  let admin: Page;
  let seed: PackageTexts[];

  test.beforeAll(async ({ browser }) => {
    admin = await openPackages(browser);
    seed = await adminPackages(admin);
    // The seed of Development: 4 hours and 50 km with every price, then 8 hours and 100 km for the 4-seat car.
    expect(seed.map(([hours, km]) => [hours, km])).toEqual([
      ["4", "50"],
      ["8", "100"],
    ]);
  });

  test.afterEach(async () => {
    // Back to the packages the test found, whatever a failed test left.
    await restore(admin, seed);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC19 adding a package of 4 hours and 50 km for both cars and saving shows it on the web in the 6 languages within 30 seconds", async ({
    page,
  }) => {
    await addPackage(admin, [
      "4",
      "50",
      "910000",
      "",
      "",
      "1.110.000",
      "210,000",
      "11000",
    ]);
    await expect(
      blocks(admin).last().getByText("Web hiện: 4 giờ · tối đa 50 km"),
    ).toBeVisible();

    await save(admin);

    expect((await adminPackages(admin)).at(-1)).toEqual([
      "4",
      "50",
      "910.000",
      "",
      "",
      "1.110.000",
      "210.000",
      "11.000",
    ]);
    const names = new Map<string, string | undefined>();
    await expect(async () => {
      for (const locale of LOCALES) {
        const cards = await webPackages(page, locale);
        expect(cards.map(({ prices }) => prices)).toEqual([
          ["800000", "1000000"],
          ["1300000"],
          ["910000", "1110000"],
        ]);
        // The same hours and km as the first package, so the same name in that language.
        expect(cards[2]?.name).toBe(cards[0]?.name);
        names.set(locale, cards[2]?.name);
      }
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    expect(names.get("en")).toBe("4 hours · up to 50 km");
    expect(names.get("vi")).toBe("4 giờ · tối đa 50 km");
  });

  test("AC19 moving a package down, then removing it, on a phone, changes the web within 30 seconds of each save", async ({
    page,
  }) => {
    await admin.setViewportSize(PHONE);

    await admin
      .getByRole("button", { name: "Chuyển gói 4 giờ, 50 km xuống" })
      .click();
    await save(admin);

    await expect(async () => {
      expect(await webNames(page)).toEqual([
        "8 hours · up to 100 km",
        "4 hours · up to 50 km",
      ]);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

    await admin.getByRole("button", { name: "Bỏ gói 8 giờ, 100 km" }).click();
    await saveButton(admin).click();

    await expect(async () => {
      expect(await webNames(page)).toEqual(["4 hours · up to 50 km"]);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await admin.reload();
    await expect(blocks(admin)).toHaveCount(1);
  });

  const HOURS = "Nhập số giờ từ 1 đến 24.";
  const KM = "Nhập giới hạn km từ 1 đến 1.000.";
  const PRICE = "Nhập giá từ 1.000 đến 100.000.000 ₫.";
  // The fields of the second package, 8 hours and 100 km with only the 4-seat price; what is typed; and what it says.
  const REFUSALS = [
    ["hours out of 1 to 24", "Số giờ, gói 2", "25", HOURS],
    ["km out of 1 to 1.000", "Giới hạn km, gói 2", "1001", KM],
    ["a price under 1.000", "Giá trọn gói, Xe 4 chỗ, gói 2", "999", PRICE],
    [
      "a price over 100.000.000",
      "Giá mỗi giờ vượt, Xe 4 chỗ, gói 2",
      "100000001",
      PRICE,
    ],
    [
      "a price that is not a whole number",
      "Giá mỗi km vượt, Xe 4 chỗ, gói 2",
      "8000,5",
      "Giá phải là một số.",
    ],
    [
      "a package with no package price",
      "Giá trọn gói, Xe 4 chỗ, gói 2",
      "",
      "Nhập ít nhất một giá trọn gói.",
    ],
    [
      "an extra price of a car with no package price",
      "Giá mỗi giờ vượt, Xe 7 chỗ, gói 2",
      "200000",
      "Nhập giá trọn gói trước, hay xóa giá vượt.",
    ],
  ] as const;

  for (const [what, name, typed, message] of REFUSALS) {
    test(`AC19 refuses ${what} at its field, and nothing is saved`, async ({
      page,
    }) => {
      const saves: string[] = [];
      const countSave = (request: Request) => {
        if (request.method() === "PUT") saves.push(request.url());
      };
      admin.on("request", countSave);
      const field = admin.getByRole("textbox", { name, exact: true });

      await field.fill(typed);
      await saveButton(admin).click();

      await expect(admin.getByRole("alert")).toContainText(
        "Có 1 lỗi, chưa lưu.",
      );
      await expect(admin.getByRole("alert")).toBeFocused();
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(message);
      await admin.getByRole("alert").getByRole("link").click();
      await expect(field).toBeFocused();
      admin.off("request", countSave);
      expect(saves).toEqual([]);
      await admin.reload();
      await expect(blocks(admin)).toHaveCount(2);
      expect(await adminPackages(admin)).toEqual(seed);
      expect(await webNames(page)).toEqual([
        "4 hours · up to 50 km",
        "8 hours · up to 100 km",
      ]);
    });
  }
});
