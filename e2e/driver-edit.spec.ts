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
import { htmlOf } from "../apps/web/e2e/support/html";
import { cutTexts, smallTargets } from "../apps/web/e2e/support/page-checks";

// A driver through both apps (Story PCAR-183; AC14, AC15, AC17, AC18 and AC22 of docs/specs/PCAR-154/spec.md): the owner
// adds or edits a driver in the admin (ADM-FLT04) and saves; within 30 seconds the page of the drivers (USR-FLT02) and
// the band of the page of the cars (USR-FLT01.9) follow. A driver who takes the consent back is gone from the web with
// the photo, whose old links answer 404.
//
// Tagged @local: only the apps started here reach this api, and the tests save drivers on it. It runs serially and puts
// the three drivers of the seed back after each test, as the E2E of the web reads them (apps/web/e2e/drivers.spec.ts):
// run it on its own, not next to those. Two things stay: the day of the consent of Demo Bình, which the api writes, so
// a consent given again is of today; and the driver a test adds, as no driver is deleted: hidden, with no photo, consent
// or text, at the end of the list. The admin speaks Vietnamese, as its owner does.

const WEB_DEADLINE_MS = 30_000;
const FIRST_VISIT_MS = 20_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const TABLET = { width: 768, height: 1024 };
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 568 };
const LIST_PATH = "/fleet/drivers";
const API_PATH = "/api/v1/admin/drivers";
const DRIVERS_PAGE = "/en/drivers";
const CARS_PAGE = "/en/cars";
const HIGHLIGHT = "Câu nổi bật";
const INTRODUCTION = "Giới thiệu";
const NAME = "Tên gọi hiện trên web";
const YEAR = "Lái xe từ năm";
const EVERYTHING_MISSING =
  "Còn thiếu: đồng ý, ảnh, năm bắt đầu lái, nơi sống, ngôn ngữ nói được, câu nổi bật tiếng Anh, lời giới thiệu tiếng Anh";
const CONFLICT =
  "Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.";

const LANGUAGES = {
  en: "English",
  vi: "Tiếng Việt",
  ko: "한국어",
  zh: "中文",
  ja: "日本語",
  fr: "Français",
} as const;
type Language = keyof typeof LANGUAGES;
const LOCALES = Object.keys(LANGUAGES) as Language[];

const AN = "01970000-0000-7000-8000-000000001301";
const BINH = "01970000-0000-7000-8000-000000001302";
const CHI = "01970000-0000-7000-8000-000000001303";

/** What the tests read of a driver of GET /api/v1/admin/drivers. */
interface Driver {
  id: string;
  firstName: string;
  photo: { id: string; key: string } | null;
  consentedOn: string | null;
  isVisible: boolean;
  translations: Record<
    Language,
    { highlight: string | null; introduction: string | null }
  >;
  version: number;
  savedAt: string;
}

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

/** Opens the form of a driver, and gives the driver the api answered it. */
async function openForm(admin: Page, driverId: string): Promise<Driver> {
  const answer = admin.waitForResponse(
    (response) =>
      response.url().endsWith(`${API_PATH}/${driverId}`) &&
      response.request().method() === "GET",
  );
  await admin.goto(`${LIST_PATH}/${driverId}`);
  await expect(admin.getByRole("tablist")).toBeVisible({
    timeout: FIRST_VISIT_MS,
  });
  return (await (await answer).json()) as Driver;
}

/** Opens the list, and gives the drivers the api answered it. */
async function openList(admin: Page): Promise<Driver[]> {
  const answer = admin.waitForResponse((response) =>
    response.url().endsWith(API_PATH),
  );
  await admin.goto(LIST_PATH);
  await expect(admin.getByRole("table")).toBeVisible({
    timeout: FIRST_VISIT_MS,
  });
  return ((await (await answer).json()) as { drivers: Driver[] }).drivers;
}

const field = (admin: Page, name: string): Locator =>
  admin.getByRole("textbox", { name, exact: true });

const consent = (admin: Page): Locator =>
  admin.getByRole("checkbox", { name: /^Tài xế đồng ý/ });

const shown = (admin: Page): Locator =>
  admin.getByRole("switch", { name: "Hiện trên web", exact: true });

const openTab = (admin: Page, language: Language): Promise<void> =>
  admin
    .getByRole("tab", { name: new RegExp(`^${LANGUAGES[language]}`) })
    .click();

/** Saves, and gives the answer. */
async function pressSave(admin: Page) {
  const answer = admin.waitForResponse(
    (response) =>
      response.url().includes(API_PATH) &&
      ["POST", "PUT"].includes(response.request().method()),
  );
  await admin.getByRole("button", { name: "Lưu", exact: true }).click();
  return answer;
}

/** Saves, and waits for the time of the save in the save bar (ADM-FLT04.12). */
async function save(admin: Page): Promise<Driver> {
  const response = await pressSave(admin);
  expect(response.ok()).toBe(true);
  await expect(
    admin
      .getByRole("status")
      .filter({ hasText: /^Đã lưu lúc \d{2}:\d{2}$/, visible: true }),
  ).toHaveCount(1);
  return (await response.json()) as Driver;
}

/** Reads the web until `check` passes, within the 30 seconds of NFR4. */
const withinDeadline = (check: () => Promise<void>): Promise<void> =>
  expect(check).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

/** What the web would show of a driver: the name, the key of the photo and the texts. */
function tracesOf({ firstName, photo, translations }: Driver): string[] {
  return [
    firstName,
    ...(photo === null ? [] : [photo.key]),
    ...LOCALES.flatMap((locale) => Object.values(translations[locale])).filter(
      (text) => text !== null,
    ),
  ];
}

/**
 * What HTML and JSON write of a text as it is: the longest part with no character either one escapes, of its first line,
 * as the last one, "a sample profile", is the same for the three drivers.
 */
function plainPartOf(text: string): string {
  const [firstLine = ""] = text.split("\n");
  return firstLine
    .split(/['"&<>]/)
    .reduce((longest, part) => (part.length > longest.length ? part : longest));
}

/** No page and no public API says anything of a driver (AC17). */
async function expectGone(
  request: APIRequestContext,
  driver: Driver,
): Promise<void> {
  const traces = tracesOf(driver).map(plainPartOf);
  const paths = [
    "/en",
    ...LOCALES.flatMap((locale) => [`/${locale}/drivers`, `/${locale}/cars`]),
    ...LOCALES.map(
      (locale) => `${localAdminUrl()}/api/v1/drivers?locale=${locale}`,
    ),
  ];
  const found: string[] = [];
  for (const path of paths) {
    const { status, html } = await htmlOf(request, path);
    expect(status, path).toBe(200);
    found.push(
      ...traces
        .filter((trace) => html.includes(trace))
        .map((trace) => `${path}: ${trace}`),
    );
  }
  expect(found).toEqual([]);
}

/** The old links of a photo, on the web and on the public API, in both sizes. */
async function statusesOf(
  request: APIRequestContext,
  key: string,
): Promise<number[]> {
  const statuses: number[] = [];
  for (const size of ["small", "large"])
    for (const root of ["", `${localAdminUrl()}/api/v1`])
      statuses.push(
        (await htmlOf(request, `${root}/driver-photos/${key}-${size}.jpg`))
          .status,
      );
  return statuses;
}

/** The foot of the page, where the save bar is at its own place and not over the fields that scroll under it. */
async function textsCut(admin: Page) {
  await admin.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  return cutTexts(admin);
}

/** The controls smaller than 44 px, but for the devtools of the dev server and the file picker behind "Đổi ảnh". */
async function smallControls(admin: Page) {
  return (await smallTargets(admin)).filter(
    ({ name, width }) => width > 1 && name !== "Open Tanstack query devtools",
  );
}

const overflows = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );

test.describe.configure({ mode: "serial" });

test.describe("a driver through the admin and the web @local", () => {
  test.describe.configure({ timeout: 240_000 });

  let admin: Page;
  /** The three drivers of the seed before the first test. */
  let originals: Driver[];
  /** The driver the first test adds. */
  let added: Driver;

  /** Everything but what each save changes: the version, the time, and the day of a consent given again. */
  const comparable = (driver: Driver) =>
    JSON.stringify({
      ...driver,
      consentedOn: driver.consentedOn !== null,
      version: null,
      savedAt: null,
    });

  const seeded = (drivers: Driver[]) =>
    drivers.filter(({ id }) => [AN, BINH, CHI].includes(id));

  const originalOf = (driverId: string): Driver => {
    const driver = originals.find(({ id }) => id === driverId);
    if (driver === undefined)
      throw new Error(`the seed has no driver ${driverId}`);
    return driver;
  };

  /** The page of the drivers has each of the three, and the band of the cars their photos. */
  async function expectAllShown(request: APIRequestContext): Promise<void> {
    const { html } = await htmlOf(request, DRIVERS_PAGE);
    const { html: cars } = await htmlOf(request, CARS_PAGE);
    for (const { firstName, photo } of originals) {
      expect(html).toContain(firstName);
      expect(html).toContain(photo?.key);
      expect(cars).toContain(photo?.key);
    }
  }

  test.beforeAll(async ({ browser, request }) => {
    test.setTimeout(240_000);
    admin = await openAdmin(browser);
    originals = seeded(await openList(admin));
    expect(originals.map(({ isVisible }) => isVisible)).toEqual([
      true,
      true,
      true,
    ]);
    // The dev server builds each page on its first visit, and may have asked for the drivers before the api was up: it
    // then keeps an empty answer for 60 seconds at most (NFR5). Neither is part of the 30 seconds.
    await expect(() => expectAllShown(request)).toPass({
      timeout: 90_000,
      intervals: [1_000, 5_000],
    });
  });

  /** A driver a test hid is put back by the form, as the owner would. */
  test.afterEach(async ({ request }) => {
    await admin.setViewportSize(DESKTOP);
    for (const { id, isVisible } of seeded(await openList(admin))) {
      if (isVisible) continue;
      await openForm(admin, id);
      await consent(admin).check();
      await shown(admin).click();
      await save(admin);
    }
    expect(seeded(await openList(admin)).map(comparable)).toEqual(
      originals.map(comparable),
    );
    await withinDeadline(() => expectAllShown(request));
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC14 a new driver with a name alone goes to the end of the list, which says what is missing, and not to the web", async ({
    request,
  }) => {
    const before = await openList(admin);
    await admin
      .getByRole("main")
      .getByRole("link", { name: "Thêm tài xế", exact: true })
      .click();
    await field(admin, NAME).fill("Demo Em");
    added = await save(admin);

    // The form goes on at the address of the driver.
    await expect(admin).toHaveURL(new RegExp(`${LIST_PATH}/${added.id}$`));
    await expect(admin.getByRole("heading", { level: 1 })).toHaveText(
      "Demo Em",
    );
    const after = await openList(admin);
    expect(after.map(({ id }) => id)).toEqual([
      ...before.map(({ id }) => id),
      added.id,
    ]);
    const row = admin.getByRole("row").last();
    await expect(row).toContainText("Demo Em");
    await expect(
      row.getByText(EVERYTHING_MISSING, { exact: true }),
    ).toBeVisible();
    await expectGone(request, added);
  });

  test("AC15 AC22 a hidden driver keeps the day of the consent, and nothing that was removed is there once the form opens again", async ({
    request,
  }) => {
    const { photoPng } = await import("../apps/admin/e2e/support/images");
    await openForm(admin, added.id);
    const uploaded = admin.waitForResponse((response) =>
      response.url().endsWith("/api/v1/admin/driver-photos"),
    );
    await admin
      .getByTestId("image-upload-input")
      .setInputFiles(photoPng("demo.png", 800, 1000));
    expect((await uploaded).status()).toBe(201);
    await field(admin, YEAR).fill("2015");
    await admin
      .getByRole("combobox", { name: "Sống ở" })
      .selectOption({ label: "Quảng Bình" });
    await admin.getByRole("checkbox", { name: "English", exact: true }).check();
    await consent(admin).check();
    for (const language of ["en", "ko"] as const) {
      await openTab(admin, language);
      await field(admin, HIGHLIGHT).fill(`A test highlight, ${language}`);
      await field(admin, INTRODUCTION).fill(`A test text, ${language}`);
    }
    const full = await save(admin);
    const [year, month, day] = (full.consentedOn ?? "").split("-");
    await expect(
      admin.getByText(`Đã đồng ý ngày ${day}/${month}/${year}.`, {
        exact: true,
      }),
    ).toBeVisible();
    // Nothing is missing any more, and the web still has nothing of a driver who is off.
    await openList(admin);
    const row = admin.getByRole("row").filter({ hasText: "Demo Em" }).last();
    await expect(row.getByText(/^Còn thiếu/)).toHaveCount(0);
    await expectGone(request, full);

    await openForm(admin, added.id);
    await consent(admin).uncheck();
    await admin.getByRole("button", { name: "Gỡ ảnh", exact: true }).click();
    for (const language of ["en", "ko"] as const) {
      await openTab(admin, language);
      await field(admin, HIGHLIGHT).fill("");
      await field(admin, INTRODUCTION).fill("");
    }
    await field(admin, NAME).fill("Demo Trống");
    await save(admin);

    const emptied = await openForm(admin, added.id);
    expect(emptied).toMatchObject({
      firstName: "Demo Trống",
      photo: null,
      consentedOn: null,
      isVisible: false,
    });
    await expect(admin.getByText("Chưa có ảnh", { exact: true })).toBeVisible();
    await expect(admin.getByText(/^Đã đồng ý ngày/)).toHaveCount(0);
    for (const language of LOCALES) {
      await openTab(admin, language);
      await expect(field(admin, HIGHLIGHT)).toHaveValue("");
      await expect(field(admin, INTRODUCTION)).toHaveValue("");
    }
    expect(await statusesOf(request, full.photo?.key ?? "")).toEqual([
      404, 404, 404, 404,
    ]);
  });

  test("AC15 a second tab with the same driver open cannot save over the first one", async () => {
    // A tab of its own account of the same admin, opened before the first one saves.
    const browser = admin.context().browser();
    if (browser === null) throw new Error("the admin has no browser");
    const later = await openAdmin(browser);
    await openForm(later, added.id);
    await openForm(admin, added.id);

    await field(admin, NAME).fill("Demo Cuối");
    await save(admin);
    await field(later, YEAR).fill("2001");
    const refused = await pressSave(later);

    expect(refused.status()).toBe(409);
    await expect(later.getByRole("alert")).toHaveText(CONFLICT);
    // What was typed stays, and nothing of it was saved.
    await expect(field(later, YEAR)).toHaveValue("2001");
    await openForm(admin, added.id);
    await expect(field(admin, NAME)).toHaveValue("Demo Cuối");
    await expect(field(admin, YEAR)).toHaveValue("2015");
    await later.context().close();
  });

  test("AC15 AC17 a driver who takes the consent back leaves the web within 30 seconds, and comes back with it", async ({
    page,
    request,
  }) => {
    const original = originalOf(BINH);
    const key = original.photo?.key ?? "";
    expect(await statusesOf(request, key)).toEqual([200, 200, 200, 200]);
    // The public API never says when a driver agreed.
    const publicApi = await htmlOf(
      request,
      `${localAdminUrl()}/api/v1/drivers?locale=en`,
    );
    expect(publicApi.html).toContain(original.firstName);
    expect(publicApi.html).not.toMatch(/consent/i);
    expect(publicApi.html).not.toContain(original.consentedOn);

    await openForm(admin, BINH);
    await consent(admin).uncheck();
    await expect(shown(admin)).not.toBeChecked();
    await expect(
      admin.getByText("Đã chuyển sang ẩn vì tài xế không còn đồng ý.", {
        exact: true,
      }),
    ).toBeVisible();
    const hidden = await save(admin);
    expect(hidden).toMatchObject({ consentedOn: null, isVisible: false });
    // The photo has no copy anywhere: its links stop with the save.
    expect(await statusesOf(request, key)).toEqual([404, 404, 404, 404]);
    await withinDeadline(() => expectGone(request, original));
    await page.goto(DRIVERS_PAGE);
    await expect(page.locator(`section[id="driver-${AN}"]`)).toBeVisible();
    await expect(page.locator(`section[id="driver-${BINH}"]`)).toHaveCount(0);

    // Shown again only with the consent, and with nothing to type or to upload again.
    await openForm(admin, BINH);
    await expect(
      admin.getByText("Đang ẩn trên web.", { exact: true }),
    ).toBeVisible();
    await shown(admin).click();
    await admin.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(admin.getByRole("alert").getByRole("listitem")).toHaveText([
      "Ô đồng ý: Cần tài xế đồng ý trước khi hiện trên web.",
    ]);
    await consent(admin).check();
    const back = await save(admin);
    expect(comparable(back)).toBe(comparable(original));
    await withinDeadline(() => expectAllShown(request));
    expect(await statusesOf(request, key)).toEqual([200, 200, 200, 200]);
  });

  test("AC17 a driver turned off leaves the web within 30 seconds, and keeps the consent and the day of it", async ({
    request,
  }) => {
    const original = originalOf(CHI);
    await openForm(admin, CHI);
    await shown(admin).click();
    const hidden = await save(admin);

    expect(hidden).toMatchObject({
      isVisible: false,
      consentedOn: original.consentedOn,
    });
    await withinDeadline(() => expectGone(request, original));
    expect(await statusesOf(request, original.photo?.key ?? "")).toEqual([
      404, 404, 404, 404,
    ]);

    await shown(admin).click();
    const back = await save(admin);
    expect(back.consentedOn).toBe(original.consentedOn);
    await withinDeadline(() => expectAllShown(request));
  });

  test("AC18 the list and the form cut no text, scroll sideways at no size, and have targets of 44 px on a phone", async () => {
    for (const viewport of [DESKTOP, TABLET, PHONE, SMALL_PHONE])
      await test.step(`${viewport.width} px`, async () => {
        await admin.setViewportSize(viewport);
        await openList(admin);
        await expect(
          admin.getByText(/^Còn thiếu: đồng ý, ảnh/).last(),
        ).toBeVisible();
        expect(await overflows(admin)).toBe(false);
        expect(await textsCut(admin)).toEqual([]);
        if (viewport.width <= PHONE.width)
          expect(await smallControls(admin)).toEqual([]);

        await openForm(admin, AN);
        for (const language of LOCALES) {
          await openTab(admin, language);
          expect(await overflows(admin)).toBe(false);
          expect(await textsCut(admin)).toEqual([]);
        }
        if (viewport.width <= PHONE.width)
          expect(await smallControls(admin)).toEqual([]);
      });
  });
});
