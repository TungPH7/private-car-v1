import { readFileSync } from "node:fs";

import {
  type Browser,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";
import { cutTexts, smallTargets } from "../apps/web/e2e/support/page-checks";

// The FAQ through both apps (Story PCAR-162, AC20, AC21, AC27 and AC30 of docs/specs/PCAR-152/spec.md): the owner adds,
// edits, turns off, moves and deletes a question in the admin (ADM-INFO03), and within 30 seconds the web shows it
// (USR-INFO04). A question with no text in a language is not on the web in that language. Two admins at once: the second
// save is refused, and nothing of the first is lost.
//
// Tagged @local: only the apps started here reach this api, and the tests save on it. They run serially, change only
// questions they add, last in the group of the airport, and delete them after each test: the questions the E2E of the
// web and of the api read stay as they were. The admin speaks Vietnamese, as its owner does.

const WEB_DEADLINE_MS = 30_000;
const FIRST_VISIT_MS = 20_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
/** As tall as the dialog of a question needs, so none of its texts is under its fold. */
const PHONE_HEIGHT = 1200;
const GROUP = "Đón sân bay";
/** How the questions of these tests begin, by which they are found and deleted. */
const MARK = "E2E question";
const LANGUAGES = [
  "English",
  "Tiếng Việt",
  "한국어",
  "中文",
  "日本語",
  "Français",
] as const;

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

/** An admin signed in, in a browser of its own. */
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

const button = (scope: Page | Locator, name: string) =>
  scope.getByRole("button", { name, exact: true });
const list = (admin: Page) =>
  admin.getByRole("list", { name: "Câu hỏi", exact: true });
const shownSwitch = (admin: Page, question: string) =>
  admin.getByRole("switch", { name: `Hiện câu hỏi ${question} trên web` });

async function openFaq(admin: Page): Promise<void> {
  await admin.goto("/pages/faq");
  await expect(list(admin)).toBeVisible({ timeout: FIRST_VISIT_MS });
}

/** Opens the dialog of a question, by its title in the list. */
async function openQuestion(admin: Page, question: string): Promise<Locator> {
  await button(admin, `Sửa câu hỏi ${question}`).click();
  const dialog = admin.getByRole("dialog", { name: "Sửa câu hỏi" });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function openTab(dialog: Locator, language: string): Promise<void> {
  await dialog.getByRole("tab", { name: new RegExp(`^${language}`) }).click();
}

/** Fills the question and the answer of the language in view. */
async function fill(
  dialog: Locator,
  question: string,
  answer: string,
): Promise<void> {
  await dialog.getByRole("textbox", { name: "Câu hỏi" }).fill(question);
  await dialog.getByRole("textbox", { name: "Trả lời" }).fill(answer);
}

/** Saves the dialog, which closes once the api has saved. */
async function saveDialog(dialog: Locator): Promise<void> {
  await button(dialog, "Lưu").click();
  await expect(dialog).toHaveCount(0);
}

/** Adds a question to the group of the airport, in English alone. */
async function addQuestion(admin: Page, question: string): Promise<void> {
  await button(admin, "Thêm câu hỏi").click();
  const dialog = admin.getByRole("dialog", { name: "Thêm câu hỏi" });
  await dialog
    .getByRole("combobox", { name: "Nhóm" })
    .selectOption({ label: GROUP });
  await fill(dialog, question, "See our [contact page](/contact).");
  await saveDialog(dialog);
  await expect(shownSwitch(admin, question)).toBeChecked();
}

async function deleteQuestion(admin: Page, question: string): Promise<void> {
  const dialog = await openQuestion(admin, question);
  await button(dialog, "Xóa câu hỏi").click();
  await button(admin.getByRole("alertdialog"), "Xóa").click();
  await expect(shownSwitch(admin, question)).toHaveCount(0);
}

/** Saves the order and the switches, and waits until nothing is left to save. */
async function saveList(admin: Page): Promise<void> {
  await button(admin, "Lưu").click();
  await expect(admin.getByText("Có thay đổi chưa lưu")).toHaveCount(0);
  await expect(admin.getByText(/^Đã lưu lúc \d{2}:\d{2}/).first()).toBeVisible();
}

/** Waits until the web shows these questions of the tests, and no other, in this order, at `path`. */
async function expectOnWeb(
  page: Page,
  path: string,
  questions: string[],
): Promise<void> {
  await expect(async () => {
    await page.goto(path);
    const shown = await page
      .getByRole("main")
      .locator("details > summary")
      .allInnerTexts();
    expect(
      shown
        .map((text) => text.trim())
        .filter((text) => text.startsWith(MARK)),
    ).toEqual(questions);
  }).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });
}

/** The questions of the tests the list shows, by their titles, in order. */
async function markedInList(admin: Page): Promise<string[]> {
  const titles = await list(admin).locator(".rows__title").allInnerTexts();
  return titles.filter((title) => title.startsWith(MARK));
}

function overflows(admin: Page): Promise<boolean> {
  return admin.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
}

/** The texts that do not read whole, but for those a screen reader alone reads, which are cut on purpose. */
async function textsCut(admin: Page) {
  return (await cutTexts(admin)).filter(
    ({ by }) => !by.includes("visually-hidden"),
  );
}

/** The controls smaller than 44 px, but for the devtools that only the dev server has. */
async function smallControls(admin: Page) {
  return (await smallTargets(admin)).filter(
    ({ name }) => name !== "Open Tanstack query devtools",
  );
}

test.describe.configure({ mode: "serial" });

test.describe("the FAQ through the admin and the web @local", () => {
  test.describe.configure({ timeout: 180_000 });

  let admin: Page;

  test.beforeAll(async ({ browser }) => {
    admin = await openAdmin(browser);
  });

  test.beforeEach(async () => {
    await openFaq(admin);
  });

  test.afterEach(async () => {
    await admin.setViewportSize(DESKTOP);
    await openFaq(admin);
    for (const question of await markedInList(admin))
      await deleteQuestion(admin, question);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC20 a question added, translated, turned off, moved and deleted in the admin is so on the web within 30 seconds", async ({
    page,
  }) => {
    const first = `${MARK}: can I bring a surfboard?`;
    const second = `${MARK}: do you wait at the gate?`;
    const french = `${MARK} : une planche de surf ?`;

    await test.step("add", async () => {
      await addQuestion(admin, first);
      await expectOnWeb(page, "/en/faq", [first]);
      const item = page.locator("details", { hasText: first });
      await item.locator("summary").click();
      await expect(
        item.getByRole("link", { name: "contact page" }),
      ).toHaveAttribute("href", /\/en\/contact$/);
      await expectOnWeb(page, "/fr/faq", []);
    });

    await test.step("translate", async () => {
      const dialog = await openQuestion(admin, first);
      await openTab(dialog, "Français");
      await fill(dialog, french, "Oui.");
      await saveDialog(dialog);
      await expectOnWeb(page, "/fr/faq", [french]);
    });

    await test.step("move", async () => {
      await addQuestion(admin, second);
      await button(admin, `Chuyển câu ${second} lên`).click();
      expect(await markedInList(admin)).toEqual([second, first]);
      await saveList(admin);
      await expectOnWeb(page, "/en/faq", [second, first]);
    });

    await test.step("turn off", async () => {
      await shownSwitch(admin, second).click();
      await saveList(admin);
      await expectOnWeb(page, "/en/faq", [first]);
      await admin.reload();
      await expect(shownSwitch(admin, second)).not.toBeChecked({
        timeout: FIRST_VISIT_MS,
      });
    });

    await test.step("delete", async () => {
      await deleteQuestion(admin, first);
      await expectOnWeb(page, "/en/faq", []);
    });
  });

  test("AC20 a save over a list or a question that changed elsewhere is refused, and what the other admin saved stays", async ({
    browser,
  }) => {
    const question = `${MARK}: two admins?`;
    const renamed = `${MARK}: two admins at once?`;
    await addQuestion(admin, question);
    const other = await openAdmin(browser);
    try {
      await openFaq(other);
      const late = await openQuestion(other, question);

      const dialog = await openQuestion(admin, question);
      await fill(dialog, renamed, "The first save wins.");
      await saveDialog(dialog);

      await fill(late, `${MARK}: lost?`, "No.");
      await button(late, "Lưu").click();
      await expect(late.getByRole("alert")).toHaveText(
        "Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.",
      );
      await button(late, "Hủy").click();
      await button(other, "Bỏ thay đổi").click();

      await shownSwitch(other, question).click();
      await button(other, "Lưu").click();
      await expect(other.getByRole("alert")).toContainText(
        "Danh sách đã đổi ở nơi khác",
      );
      await button(other, "Tải lại").click();
      await expect(shownSwitch(other, renamed)).toBeChecked();
      await expect(other.getByText("Có thay đổi chưa lưu")).toHaveCount(0);
    } finally {
      await other.context().close();
    }
  });

  test("AC21 a question the admin refuses, or a delete that is not confirmed, changes nothing on the web", async ({
    page,
  }) => {
    const question = `${MARK}: still here?`;
    await addQuestion(admin, question);
    const dialog = await openQuestion(admin, question);
    await fill(dialog, `${MARK}: changed?`, "");
    await button(dialog, "Lưu").click();
    await expect(
      dialog.getByText("Điền câu trả lời tiếng Anh."),
    ).toBeVisible();

    await button(dialog, "Xóa câu hỏi").click();
    await button(admin.getByRole("alertdialog"), "Hủy").click();
    await button(dialog, "Hủy").click();
    await button(admin, "Bỏ thay đổi").click();

    await expectOnWeb(page, "/en/faq", [question]);
  });

  for (const width of [390, 768, 320]) {
    test(`AC27 the list and the dialog fit ${width} px in the 6 languages, with no cut text`, async () => {
      await admin.setViewportSize({ width, height: PHONE_HEIGHT });
      await openFaq(admin);
      // The save bar is at its own place at the foot of the page, not over the questions that scroll under it.
      await list(admin).getByRole("switch").first().click();
      await expect(admin.getByText("Có thay đổi chưa lưu")).toBeVisible();
      await admin.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      expect(await overflows(admin)).toBe(false);
      expect(await textsCut(admin)).toEqual([]);
      if (width === 390) expect(await smallControls(admin)).toEqual([]);
      await button(admin, "Hủy thay đổi").click();

      await list(admin)
        .getByRole("button", { name: /^Sửa câu hỏi / })
        .first()
        .click();
      const dialog = admin.getByRole("dialog", { name: "Sửa câu hỏi" });
      for (const language of LANGUAGES) {
        await test.step(language, async () => {
          await openTab(dialog, language);
          expect(await overflows(admin)).toBe(false);
          expect(
            await dialog.evaluate(
              (element) => element.scrollWidth <= element.clientWidth,
            ),
          ).toBe(true);
          // The dialog lies over the texts of the list, which is no text cut.
          expect(
            (await textsCut(admin)).filter(
              ({ by }) => !by.startsWith("the text"),
            ),
          ).toEqual([]);
          if (width === 390) expect(await smallControls(admin)).toEqual([]);
        });
      }
    });
  }

  test("AC30 the web keeps its questions when a save has no account of the admin", async ({
    page,
    request,
  }) => {
    const question = `${MARK}: no account?`;
    const answer = await request.post(
      `${localAdminUrl()}/api/v1/admin/faq-items`,
      {
        data: {
          group: "airport",
          isVisible: true,
          translations: {
            en: { question, answer: "Never." },
            vi: null,
            ko: null,
            zh: null,
            ja: null,
            fr: null,
          },
        },
      },
    );

    expect(answer.status()).toBe(401);
    await openFaq(admin);
    expect(await markedInList(admin)).toEqual([]);
    await expectOnWeb(page, "/en/faq", []);
  });
});
