import { readFileSync } from "node:fs";

import {
  type Browser,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";
import { headOf, metaContents } from "../apps/web/e2e/support/html";
import { cutTexts, smallTargets } from "../apps/web/e2e/support/page-checks";

// The information pages through both apps (Story PCAR-161, AC18 and AC5 of docs/specs/PCAR-152/spec.md): the owner edits
// a page in the admin (ADM-INFO02) and saves; within 30 seconds the web shows the new text and its "Last updated"
// (USR-INFO05). A language with no text shows the English one with noindex, until its text is saved. The api asks the web
// to revalidate the page after the commit.
//
// Tagged @local: only the apps started here reach this api, and the test saves pages on it. It runs serially and puts
// the texts back after each test, as the E2E of the web reads them (apps/web/e2e/info-pages.spec.ts): run it on its own,
// not next to those. The admin speaks Vietnamese, as its owner does.

const WEB_DEADLINE_MS = 30_000;
const FIRST_VISIT_MS = 20_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PAGES = [
  "about",
  "how-booking-works",
  "cancellation-policy",
  "privacy-policy",
  "terms",
] as const;
const LANGUAGES = [
  "English",
  "Tiếng Việt",
  "한국어",
  "中文",
  "日本語",
  "Français",
] as const;
const FIELDS = ["Tiêu đề trang (H1)", "Mô tả cho Google", "Nội dung"] as const;

/** The title, the description and the text of one language. */
type Texts = string[];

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

/** Opens the form of a page on the tab of a language, by its name, as "Tiếng Việt". */
async function openForm(
  admin: Page,
  code: string,
  language: string,
): Promise<void> {
  await admin.goto(`/pages/${code}`);
  const tab = admin.getByRole("tab", { name: new RegExp(`^${language}`) });
  await tab.click({ timeout: FIRST_VISIT_MS });
  await expect(tab).toHaveAttribute("aria-selected", "true");
}

async function textsOf(admin: Page): Promise<Texts> {
  const texts: Texts = [];
  for (const name of FIELDS) texts.push(await field(admin, name).inputValue());
  return texts;
}

async function type(admin: Page, texts: Texts): Promise<void> {
  for (const [index, name] of FIELDS.entries())
    await field(admin, name).fill(texts[index] ?? "");
}

/** Saves, and waits for the time of the save in the save bar and in the top bar (ADM-INFO02.9). */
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

/**
 * The texts that do not read whole, at the foot of the page: the save bar is at its own place there, not over the fields
 * that scroll under it.
 */
async function textsCut(admin: Page) {
  await admin.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  return cutTexts(admin);
}

/**
 * The controls smaller than 44 px, but for a link inside a sentence, whose size WCAG 2.2 leaves to the line of text, and
 * the devtools that only the dev server has. The file picker is hidden behind "Chọn ảnh", 1 px wide.
 */
async function smallControls(admin: Page) {
  const exempt = ["Cài đặt → Kênh liên hệ", "Open Tanstack query devtools"];
  return (await smallTargets(admin)).filter(
    ({ name, width }) => width > 1 && !exempt.includes(name),
  );
}

function overflows(admin: Page): Promise<boolean> {
  return admin.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
}

/** Today in Vietnam, YYYY-MM-DD, as the web dates "Last updated". */
function todayInVietnam(): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
}

test.describe.configure({ mode: "serial" });

test.describe("the information pages through the admin and the web @local", () => {
  test.describe.configure({ timeout: 180_000 });

  let admin: Page;
  /** The page, the language and the texts a test changes, to put back after it. */
  let found: { code: string; language: string; texts: Texts } | undefined;

  /** Opens a language of a page and keeps its texts, before the test changes them. */
  async function openToChange(code: string, language: string): Promise<Texts> {
    await openForm(admin, code, language);
    const texts = await textsOf(admin);
    for (const text of texts) expect(text).not.toBe("");
    found = { code, language, texts };
    return texts;
  }

  test.beforeAll(async ({ browser }) => {
    admin = await openAdmin(browser);
  });

  test.afterEach(async () => {
    await admin.setViewportSize(DESKTOP);
    // Back to the texts the test found, whatever a failed test left.
    if (found === undefined) return;
    const { code, language, texts } = found;
    found = undefined;
    await openForm(admin, code, language);
    if (JSON.stringify(await textsOf(admin)) === JSON.stringify(texts)) return;
    await type(admin, texts);
    await save(admin);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC18 saving the Vietnamese text of the Cancellation policy shows it on the web, with its new Last updated, within 30 seconds", async ({
    page,
  }) => {
    const [title = "", , body = ""] = await openToChange(
      "cancellation-policy",
      "Tiếng Việt",
    );
    const line = `Dòng thêm lúc ${new Date().toISOString()}.`;
    await field(admin, "Nội dung").fill(`${body}\n\n${line}`);
    await expect(admin.getByText("Có thay đổi chưa lưu ở VI")).toBeVisible();

    await save(admin);

    await expect(async () => {
      await page.goto("/vi/cancellation-policy");
      await expect(page.locator("article")).toContainText(line, {
        timeout: 1000,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.locator("main time")).toHaveAttribute(
      "datetime",
      todayInVietnam(),
    );
    // The other languages keep their own text.
    await page.goto("/en/cancellation-policy");
    await expect(page.locator("article")).not.toContainText(line);

    await admin.goto("/pages");
    const [year, month, day] = todayInVietnam().split("-");
    await expect(
      admin.getByRole("row", { name: /^Chính sách hủy/ }).locator("time"),
    ).toHaveText(new RegExp(`^${day}/${month}/${year} \\d{2}:\\d{2}$`), {
      timeout: FIRST_VISIT_MS,
    });
  });

  test("AC5 a page with no Japanese text shows the English one with noindex, and its own within 30 seconds of the save", async ({
    page,
    request,
    baseURL,
  }) => {
    const japanese = await openToChange("terms", "日本語");
    const [title = ""] = japanese;
    /** What the web says of /ja/terms: its H1, its robots, and where else it names the page. */
    const webState = async () => {
      const html = await (await request.get("/ja/terms")).text();
      const english = await (await request.get("/en/terms")).text();
      const sitemap = await (await request.get("/sitemap.xml")).text();
      return {
        showsJapanese: html.includes(`>${title}</h1>`),
        noindex: metaContents(headOf(html), "robots").some((content) =>
          content.includes("noindex"),
        ),
        inHreflang: /<link[^>]+hrefLang="ja"[^>]*>/i.test(headOf(english)),
        inSitemap: sitemap.includes("/ja/terms<"),
      };
    };

    await type(admin, ["", "", ""]);
    await save(admin);
    await expect(
      admin.getByText("5 trên 6 ngôn ngữ có nội dung."),
    ).toBeVisible();
    await expect(async () => {
      expect(await webState()).toEqual({
        showsJapanese: false,
        noindex: true,
        inHreflang: false,
        inSitemap: false,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await page.goto("/ja/terms");
    await expect(page.locator("article")).toHaveAttribute("lang", "en");

    await type(admin, japanese);
    await save(admin);

    await expect(async () => {
      expect(await webState()).toEqual({
        showsJapanese: true,
        noindex: false,
        inHreflang: true,
        inSitemap: true,
      });
    }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
    await page.goto("/ja/terms");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? "").origin);
  });

  for (const width of [390, 768, 320]) {
    test(`AC27 the list fits ${width} px, with no cut text`, async () => {
      await admin.setViewportSize({ width, height: 844 });
      await admin.goto("/pages");
      await expect(admin.getByRole("link", { name: /^Sửa trang/ })).toHaveCount(
        PAGES.length,
        { timeout: FIRST_VISIT_MS },
      );
      expect(await overflows(admin)).toBe(false);
      expect(await textsCut(admin)).toEqual([]);
      if (width === 390) expect(await smallControls(admin)).toEqual([]);
    });
  }

  for (const code of PAGES) {
    test(`AC27 the form of ${code} fits 390 px in the 6 languages, with no cut text and targets of 44 px`, async () => {
      await admin.setViewportSize({ width: 390, height: 844 });
      await openForm(admin, code, "English");
      // The six tabs fit the screen.
      expect(
        await admin
          .getByRole("tablist")
          .evaluate((list) => list.scrollWidth <= list.clientWidth),
      ).toBe(true);
      for (const language of LANGUAGES) {
        await test.step(language, async () => {
          await admin
            .getByRole("tab", { name: new RegExp(`^${language}`) })
            .click();
          expect(await overflows(admin)).toBe(false);
          expect(await textsCut(admin)).toEqual([]);
          expect(await smallControls(admin)).toEqual([]);
          await admin
            .getByRole("button", { name: "Xem trước", exact: true })
            .click();
          expect(await overflows(admin)).toBe(false);
          expect(await textsCut(admin)).toEqual([]);
          await admin
            .getByRole("button", { name: "Soạn", exact: true })
            .click();
        });
      }
    });
  }

  for (const width of [768, 320]) {
    test(`AC27 the form fits ${width} px, with no cut text`, async () => {
      await admin.setViewportSize({ width, height: 844 });
      await openForm(admin, "about", "English");
      expect(await overflows(admin)).toBe(false);
      expect(await textsCut(admin)).toEqual([]);
    });
  }

  test("AC30 the web keeps its text when a save has no account of the admin", async ({
    page,
    request,
  }) => {
    const answer = await request.put(
      `${localAdminUrl()}/api/v1/admin/info-pages/terms`,
      { data: { imageId: null, translations: {}, version: 0 } },
    );

    expect(answer.status()).toBe(401);
    await openForm(admin, "terms", "English");
    const [title = ""] = await textsOf(admin);
    await page.goto("/en/terms");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  });
});
