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

// A vehicle type through both apps (Story PCAR-182, AC12 and AC18 of docs/specs/PCAR-154/spec.md): the owner edits the
// 7-seat car in the admin (ADM-FLT02) and saves; within 30 seconds the page of the cars (USR-FLT01) shows it. The api
// asks the web to revalidate its vehicle types after the commit. A second tab with the same car open cannot save over
// it (NFR7).
//
// Tagged @local: only the apps started here reach this api, and the test saves the car on it. It runs serially and puts
// the car back after each test, as the E2E of the web reads it (apps/web/e2e/cars.spec.ts): run it on its own, not next
// to those. The photo comes back as the same picture under a new key, since the api drops the one it replaces; the web
// reads the key of the 4-seat car alone. The admin speaks Vietnamese, as its owner does.

const WEB_DEADLINE_MS = 30_000;
const FIRST_VISIT_MS = 20_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const TABLET = { width: 768, height: 1024 };
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 568 };
const LIST_PATH = "/fleet";
const PATH = "/fleet/cars/seat-7";
const API_PATH = "/api/v1/admin/vehicle-types/seat-7";
const CARS_PAGE = "/fr/cars";
const NEW_MODEL = "Kia Carnival ou similaire";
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

/** The amenities of the form, by the code of the api. */
const AMENITIES = {
  "air-conditioning": "Điều hòa",
  "bottled-water": "Nước uống",
  "phone-charger": "Sạc điện thoại",
  wifi: "Wi-Fi",
  "child-seat": "Ghế trẻ em khi đặt trước",
} as const;
type Amenity = keyof typeof AMENITIES;

/** What the test reads of GET /api/v1/admin/vehicle-types/seat-7. */
interface VehicleType {
  models: Record<Language, string | null>;
  image: { key: string } | null;
  largeSuitcases: number | null;
  smallBags: number | null;
  amenities: Amenity[];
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

/** Opens the form, and gives the car the api answered it. */
async function openForm(admin: Page): Promise<VehicleType> {
  const answer = admin.waitForResponse(
    (response) =>
      response.url().endsWith(API_PATH) &&
      response.request().method() === "GET",
  );
  await admin.goto(PATH);
  await expect(admin.getByRole("tablist")).toBeVisible({
    timeout: FIRST_VISIT_MS,
  });
  return (await (await answer).json()) as VehicleType;
}

const field = (admin: Page, name: string): Locator =>
  admin.getByRole("textbox", { name, exact: true });

const amenityBox = (admin: Page, amenity: Amenity): Locator =>
  admin.getByRole("checkbox", { name: AMENITIES[amenity], exact: true });

const openTab = (admin: Page, language: Language): Promise<void> =>
  admin
    .getByRole("tab", { name: new RegExp(`^${LANGUAGES[language]}`) })
    .click();

/** Saves, and gives the status of the answer with its body. */
async function pressSave(admin: Page) {
  const answer = admin.waitForResponse(
    (response) => response.request().method() === "PUT",
  );
  await admin.getByRole("button", { name: "Lưu", exact: true }).click();
  return answer;
}

/** Saves, and waits for the time of the save in the save bar (ADM-FLT02.6). */
async function save(admin: Page): Promise<VehicleType> {
  const response = await pressSave(admin);
  expect(response.status()).toBe(200);
  await expect(
    admin
      .getByRole("status")
      .filter({ hasText: /^Đã lưu lúc \d{2}:\d{2}$/, visible: true }),
  ).toHaveCount(1);
  return (await response.json()) as VehicleType;
}

/** Chooses a photo, and waits until the api has it. */
async function upload(
  admin: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  const uploaded = admin.waitForResponse((response) =>
    response.url().endsWith("/api/v1/admin/images"),
  );
  await admin.getByTestId("image-upload-input").setInputFiles(file);
  expect((await uploaded).status()).toBe(201);
  await expect(admin.getByText("Đang tải ảnh lên…")).toHaveCount(0);
}

/** Reads the web until `check` passes, within the 30 seconds of AC12. */
const withinDeadline = (check: () => Promise<void>): Promise<void> =>
  expect(check).toPass({ timeout: WEB_DEADLINE_MS, intervals: [1000] });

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

test.describe("a vehicle type through the admin and the web @local", () => {
  test.describe.configure({ timeout: 180_000 });

  let admin: Page;
  /** The car before the first test, and the bytes of its photo, to put back after each. */
  let original: VehicleType;
  let originalPhoto: Buffer;

  /** Everything but the photo, whose key changes with each upload. */
  const comparable = ({
    models,
    largeSuitcases,
    smallBags,
    amenities,
  }: VehicleType) =>
    JSON.stringify([
      Object.keys(LANGUAGES).map((language) => models[language as Language]),
      largeSuitcases,
      smallBags,
      amenities,
    ]);

  async function restore(request: APIRequestContext): Promise<void> {
    await admin.setViewportSize(DESKTOP);
    const current = await openForm(admin);
    const samePhoto = current.image?.key === original.image?.key;
    if (samePhoto && comparable(current) === comparable(original)) return;
    for (const language of Object.keys(LANGUAGES) as Language[]) {
      await openTab(admin, language);
      await field(admin, "Mẫu xe").fill(original.models[language] ?? "");
    }
    await field(admin, "Vali lớn").fill(String(original.largeSuitcases ?? ""));
    await field(admin, "Túi nhỏ").fill(String(original.smallBags ?? ""));
    for (const amenity of Object.keys(AMENITIES) as Amenity[])
      await amenityBox(admin, amenity).setChecked(
        original.amenities.includes(amenity),
      );
    if (!samePhoto)
      await upload(admin, {
        name: "original.jpg",
        mimeType: "image/jpeg",
        buffer: originalPhoto,
      });
    const saved = await save(admin);
    expect(comparable(saved)).toBe(comparable(original));
    // The same picture under a new key: what the next test compares with.
    original = saved;
    await withinDeadline(async () => {
      const { html } = await htmlOf(request, CARS_PAGE);
      expect(html).toContain(original.models.fr);
      expect(html).toContain(original.image?.key);
    });
  }

  test.beforeAll(async ({ browser, request }) => {
    test.setTimeout(240_000);
    admin = await openAdmin(browser);
    original = await openForm(admin);
    const answer = await admin.request.get(
      `/api/v1/media/${original.image?.key}.jpg`,
    );
    expect(answer.status()).toBe(200);
    originalPhoto = await answer.body();
    // The dev server builds the page on its first visit, and may have asked for the cars before the api was up: it then
    // keeps an empty answer for 60 seconds at most (NFR5). Neither is part of the 30 seconds.
    await expect
      .poll(async () => (await htmlOf(request, CARS_PAGE)).html, {
        timeout: 90_000,
        intervals: [1_000, 5_000],
      })
      .toContain(original.models.fr);
  });

  test.afterEach(async ({ request }) => {
    await restore(request);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC12 a new photo, French model, luggage and an amenity off show on the web within 30 seconds", async ({
    page,
  }) => {
    const { photoPng } = await import("../apps/admin/e2e/support/images");
    await openForm(admin);
    await upload(admin, photoPng("carnival.png", 1280, 720));
    await openTab(admin, "fr");
    await field(admin, "Mẫu xe").fill(NEW_MODEL);
    await field(admin, "Vali lớn").fill("5");
    await field(admin, "Túi nhỏ").fill("4");
    await amenityBox(admin, "wifi").uncheck();
    const saved = await save(admin);
    expect(saved.image?.key).not.toBe(original.image?.key);

    const car = page.locator("section#seat-7");
    await withinDeadline(async () => {
      await page.goto(CARS_PAGE);
      await expect(car.getByText(NEW_MODEL, { exact: true })).toBeVisible({
        timeout: 1_000,
      });
    });
    await expect(car).toContainText(/5\s*grandes valises/);
    await expect(car).toContainText(/4\s*petits sacs/);
    const amenities = car.getByRole("list", { name: "Équipements" });
    await expect(amenities.getByRole("listitem")).toHaveCount(
      original.amenities.length - 1,
    );
    await expect(amenities.getByText("Wi-Fi")).toHaveCount(0);
    await expect(car.getByRole("img").first()).toHaveAttribute(
      "src",
      new RegExp(saved.image?.key ?? "no photo"),
    );
    // The English model stays: only the French one changed.
    await page.goto("/en/cars");
    await expect(car).toContainText(original.models.en ?? "");

    // The list of the admin says the same.
    await admin.goto(LIST_PATH);
    await expect(
      admin.getByRole("row").filter({ hasText: "seat-7" }).getByText("5 / 4"),
    ).toBeVisible();
  });

  test("AC12 a second tab with the same car open cannot save over the first one", async () => {
    // A tab of its own account of the same admin, opened before the first one saves.
    const browser = admin.context().browser();
    if (browser === null) throw new Error("the admin has no browser");
    const later = await openAdmin(browser);
    await openForm(later);
    await openForm(admin);

    await field(admin, "Vali lớn").fill("7");
    await save(admin);
    await field(later, "Túi nhỏ").fill("8");
    const refused = await pressSave(later);

    expect(refused.status()).toBe(409);
    await expect(later.getByRole("alert")).toHaveText(CONFLICT);
    // What was typed stays, and nothing of it was saved.
    await expect(field(later, "Túi nhỏ")).toHaveValue("8");
    const kept = await openForm(admin);
    expect(kept.largeSuitcases).toBe(7);
    expect(kept.smallBags).toBe(original.smallBags);
    await later.context().close();
  });

  test("AC18 the list and the form cut no text, scroll sideways at no size, and have targets of 44 px on a phone", async () => {
    for (const viewport of [DESKTOP, TABLET, PHONE, SMALL_PHONE])
      await test.step(`${viewport.width} px`, async () => {
        await admin.setViewportSize(viewport);
        await admin.goto(LIST_PATH);
        await expect(admin.getByRole("link", { name: /^Sửa xe/ })).toHaveCount(
          2,
        );
        expect(await overflows(admin)).toBe(false);
        expect(await textsCut(admin)).toEqual([]);
        if (viewport.width <= PHONE.width)
          expect(await smallControls(admin)).toEqual([]);

        await openForm(admin);
        for (const language of Object.keys(LANGUAGES) as Language[]) {
          await openTab(admin, language);
          expect(await overflows(admin)).toBe(false);
          expect(await textsCut(admin)).toEqual([]);
        }
        if (viewport.width <= PHONE.width)
          expect(await smallControls(admin)).toEqual([]);
      });
  });
});
