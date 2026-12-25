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

// Epic PCAR-52. The USD exchange rate through both apps (Story PCAR-78, AC45 of docs/specs/PCAR-52/spec.md): the owner
// sets the rate on the Exchange rate page of the admin (ADM-SET02) and saves; within 30 seconds every USD price of the
// web, on the route list /en/routes (USR-ROUT01) and on a route page (USR-ROUT02), follows it, and the web shows VND only
// once the field is empty and saved. A rate that is not a whole number from 10,000 to 100,000 is refused at the field,
// and the rate in use stays. The api asks the web to revalidate its routes after the commit.
//
// Tagged @local: only the apps started here reach this api, and the test saves a rate on it. It runs serially and puts
// the rate of the seed back after each test, as the E2E of the web reads prices at that rate (apps/web/e2e/route-list.spec.ts,
// route-page.spec.ts): run it on its own, not next to those. The admin speaks Vietnamese, as its owner does.

const WEB_DEADLINE_MS = 30_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const SAVED_AT = /^Đã lưu lúc \d{2}:\d{2} · web cập nhật sau vài giây$/;
const INVALID = "Nhập một số nguyên từ 10.000 đến 100.000.";
/** The rate of the seed of Development (R__seed_dev_routes.sql of the api), which the E2E of the web price at. */
const SEED_RATE = "26.000";
/** The route of the examples of AC24: 1,200,000 VND for 4 seats and 1,500,000 VND for 7 seats. */
const ROUTE_NAME = "Hue → Hoi An";
const ROUTE_PATH = "/en/routes/hue-to-hoi-an";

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

async function openExchangeRate(browser: Browser): Promise<Page> {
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
  await page.goto("/settings/exchange-rate");
  await expect(rateField(page)).toBeVisible();
  return page;
}

function rateField(admin: Page): Locator {
  return admin.getByRole("textbox", { name: "1 USD = đồng" });
}

function saveButton(admin: Page): Locator {
  return admin.getByRole("button", { name: "Lưu", exact: true });
}

/** Types `text` in the field and saves, unless it is the rate in use already. */
async function setRate(admin: Page, text: string): Promise<void> {
  await admin.reload();
  await rateField(admin).fill(text);
  await rateField(admin).blur();
  if ((await saveButton(admin).getAttribute("aria-disabled")) !== "true") {
    await saveButton(admin).click();
    await expect(saveButton(admin)).toHaveAttribute("aria-disabled", "true");
  }
  await expect(rateField(admin)).toHaveValue(text);
}

/** The price columns of the card of the route on /en/routes: each car, its VND price, and its USD price if any. */
async function cardPrices(web: Page): Promise<string[][]> {
  return web
    .locator(".ld-route-card", {
      has: web.getByRole("heading", { name: ROUTE_NAME, exact: true }),
    })
    .locator(".ld-route-card__price")
    .evaluateAll((columns) =>
      columns.map((column) =>
        Array.from(column.children).map((cell) =>
          (cell.textContent ?? "").replace(/\s/g, " "),
        ),
      ),
    );
}

/** The "from" price at the top of the route page: the line right after the name of the route. */
async function fromPrice(web: Page): Promise<string> {
  const price = web
    .getByRole("heading", { level: 1 })
    .locator("xpath=following-sibling::p[1]");
  return (await price.innerText()).replace(/\s+/g, " ").trim();
}

test.describe.configure({ mode: "serial" });

test.describe("the USD exchange rate through the admin and the web @local", () => {
  let admin: Page;

  test.beforeAll(async ({ browser }) => {
    admin = await openExchangeRate(browser);
  });

  test.afterEach(async () => {
    // Back to the rate of the seed, whatever a failed test left.
    await setRate(admin, SEED_RATE);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC45 saving 25.000 shows the time of the save, and every USD price of the web follows it within 30 seconds", async ({
    page,
  }) => {
    // Given the rate of the seed, as on the web: 1,200,000 VND is about 46 dollars.
    await expect(rateField(admin)).toHaveValue(SEED_RATE);
    await page.goto("/en/routes");
    expect(await cardPrices(page)).toEqual([
      ["4 seats", "1,200,000 VND", "~$46"],
      ["7 seats", "1,500,000 VND", "~$58"],
    ]);

    await rateField(admin).fill("25000");
    await expect(admin.getByText("Ví dụ: 1.200.000 ₫ ≈ ~$48")).toBeVisible();
    await saveButton(admin).click();

    await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
      SAVED_AT,
    );
    await expect(rateField(admin)).toHaveValue("25.000");
    await expect(async () => {
      await page.goto("/en/routes");
      expect(await cardPrices(page)).toEqual([
        ["4 seats", "1,200,000 VND", "~$48"],
        ["7 seats", "1,500,000 VND", "~$60"],
      ]);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await page.goto(ROUTE_PATH);
    expect(await fromPrice(page)).toBe("from 1,200,000 VND ~$48 per car");
  });

  test("AC45 saving an empty field leaves only VND prices on the web within 30 seconds", async ({
    page,
  }) => {
    await rateField(admin).fill("");
    await expect(
      admin.getByText("Chưa có tỷ giá: web chỉ hiện giá VND."),
    ).toBeVisible();
    await saveButton(admin).click();

    await expect(admin.getByRole("banner").getByRole("status")).toHaveText(
      SAVED_AT,
    );
    await expect(async () => {
      await page.goto("/en/routes");
      expect(await cardPrices(page)).toEqual([
        ["4 seats", "1,200,000 VND"],
        ["7 seats", "1,500,000 VND"],
      ]);
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await page.goto(ROUTE_PATH);
    expect(await fromPrice(page)).toBe("from 1,200,000 VND per car");
    await expect(page.getByText(/~\$/)).toHaveCount(0);
  });

  for (const typed of ["9.999", "100.001", "26000.5", "26,5"]) {
    test(`AC45 refuses ${typed} at the field, and the rate in use stays on the admin and the web`, async ({
      page,
    }) => {
      const saves: string[] = [];
      const countSave = (request: Request) => {
        if (request.method() === "PUT") saves.push(request.url());
      };
      admin.on("request", countSave);
      await rateField(admin).fill(typed);
      await saveButton(admin).click();

      await expect(admin.getByRole("alert")).toHaveText(INVALID);
      await expect(rateField(admin)).toHaveAttribute("aria-invalid", "true");
      await expect(rateField(admin)).toBeFocused();
      admin.off("request", countSave);
      expect(saves).toEqual([]);
      await admin.reload();
      await expect(rateField(admin)).toHaveValue(SEED_RATE);
      await page.goto("/en/routes");
      expect(await cardPrices(page)).toEqual([
        ["4 seats", "1,200,000 VND", "~$46"],
        ["7 seats", "1,500,000 VND", "~$58"],
      ]);
    });
  }
});
