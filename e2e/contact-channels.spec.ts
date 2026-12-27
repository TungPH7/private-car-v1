import { readFileSync } from "node:fs";

import {
  type APIRequestContext,
  type Browser,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import jsQR from "jsqr";
import { parse } from "yaml";

import { test } from "../apps/web/e2e/support/fixtures";
import { graphOf, htmlOf, nodeOf } from "../apps/web/e2e/support/html";
import { cutTexts, smallTargets } from "../apps/web/e2e/support/page-checks";

// The contact channels through both apps (Story PCAR-163, AC22, AC24, AC25, AC27, AC30 and AC32 of
// docs/specs/PCAR-152/spec.md): the owner edits the channels, the QR code, the opening messages and the map in the admin
// (ADM-SET03) and saves; within 30 seconds every place of the web follows. The api asks the web to revalidate its
// settings after the commit. The app chooser of AC22 comes with its own Story (PCAR-160), and is not here yet.
//
// Tagged @local: only the apps started here reach this api, and the test saves the settings on it. It runs serially and
// puts them back after each test, as the E2E of the web reads them (apps/web/e2e/contact.spec.ts): run it on its own, not
// next to those. The admin speaks Vietnamese, as its owner does.

const WEB_DEADLINE_MS = 30_000;
const FIRST_VISIT_MS = 20_000;
const LANGUAGE_KEY = "tungph7.i18n.lang"; // gitleaks:allow reason: the name of a localStorage key, not a secret
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const PATH = "/settings/contact-channels";
const API_PATH = "/api/v1/admin/contact-settings";
const NEW_WHATSAPP = "15555550177";
const NEW_PHONE = "15555550178";
const ROUTE_PAGE = "/en/routes/da-nang-to-hoi-an";
/** The three pages with a form that writes a message in WhatsApp: the home, a tour and the hourly car hire. */
const FORM_PAGES = [
  "/en",
  "/en/day-trips/hue-city-tour-3-sites",
  "/en/hourly-car-hire",
] as const;

/** The pages AC22 reads. */
const PAGES = [...FORM_PAGES, "/en/contact", ROUTE_PAGE, "/ko/contact"];

/** The channels of the form, and the name of the field of each in the admin. */
const FIELDS = {
  whatsapp: ["WhatsApp", "WhatsApp, +"],
  zalo: ["Zalo", "Zalo, +"],
  messenger: ["Messenger", "Messenger, m.me/"],
  kakaotalk: ["KakaoTalk", "KakaoTalk"],
  line: ["LINE", "LINE"],
  wechat: ["WeChat", "WeChat"],
  phone: ["Gọi điện", "Gọi điện, +"],
} as const;
type Channel = keyof typeof FIELDS;

const LANGUAGES = {
  en: "English",
  vi: "Tiếng Việt",
  ko: "한국어",
  zh: "中文",
  ja: "日本語",
  fr: "Français",
} as const;
type Language = keyof typeof LANGUAGES;

/** What the test reads of GET /api/v1/admin/contact-settings. */
interface Settings {
  channels: Record<Channel, { value: string | null; isEnabled: boolean }>;
  wechatQr: { key: string } | null;
  openingMessages: Record<Language, string>;
  address: string | null;
  mapEmbedUrl: string | null;
  replyHours: { from: string; to: string } | null;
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

/** Opens the form, and gives the settings the api answered it. */
async function openForm(admin: Page): Promise<Settings> {
  const answer = admin.waitForResponse(
    (response) =>
      response.url().endsWith(API_PATH) && response.request().method() === "GET",
  );
  await admin.goto(PATH);
  await expect(admin.getByRole("tablist")).toBeVisible({
    timeout: FIRST_VISIT_MS,
  });
  return (await (await answer).json()) as Settings;
}

function field(admin: Page, name: string): Locator {
  return admin.getByRole("textbox", { name, exact: true });
}

function toggle(admin: Page, channel: Channel): Locator {
  return admin.getByRole("switch", {
    name: `Bật ${FIELDS[channel][0]}`,
    exact: true,
  });
}

async function turn(
  admin: Page,
  channel: Channel,
  isEnabled: boolean,
): Promise<void> {
  if (
    (await toggle(admin, channel).getAttribute("aria-checked")) !==
    String(isEnabled)
  )
    await toggle(admin, channel).click();
}

async function openTab(admin: Page, language: Language): Promise<void> {
  await admin
    .getByRole("tab", { name: new RegExp(`^${LANGUAGES[language]}`) })
    .click();
}

/** Saves, and waits for the time of the save in the save bar (ADM-SET03.8). */
async function save(admin: Page): Promise<Settings> {
  const saved = admin.waitForResponse(
    (response) => response.request().method() === "PUT",
  );
  await admin.getByRole("button", { name: "Lưu", exact: true }).click();
  const response = await saved;
  expect(response.status()).toBe(200);
  await expect(
    admin
      .getByRole("status")
      .filter({ hasText: /^Đã lưu lúc \d{2}:\d{2}$/, visible: true }),
  ).toHaveCount(1);
  return (await response.json()) as Settings;
}

/** Chooses an image of the QR code, and waits until the api has it. */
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

/** Reads the web until `check` passes, within the 30 seconds of AC22 and AC25. */
function withinDeadline(check: () => Promise<void>): Promise<void> {
  return expect(check).toPass({
    timeout: WEB_DEADLINE_MS,
    intervals: [1000],
  });
}

const footerLinks = (page: Page) =>
  page.getByRole("contentinfo").locator(".ld-chat a");

function hrefsOf(links: Locator): Promise<string[]> {
  return links.evaluateAll((all) =>
    all.map((link) => link.getAttribute("href") ?? ""),
  );
}

/** The link in WhatsApp of the form of a page, as the server writes it for a browser with no JavaScript. */
async function formLinkOf(
  browser: Browser,
  baseURL: string,
  path: string,
): Promise<string | null> {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto(path);
  const link = page
    .getByRole("main")
    .getByRole("link", { name: "Message on WhatsApp (opens in a new tab)" });
  const href = await link.first().getAttribute("href");
  await context.close();
  return href;
}

/** What a QR code says, from the pixels of an image the page has loaded. */
async function decode(image: Locator): Promise<string | undefined> {
  const { width, height, pixels } = await image.evaluate(
    (element: HTMLImageElement) => {
      const canvas = document.createElement("canvas");
      canvas.width = element.naturalWidth;
      canvas.height = element.naturalHeight;
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("no 2d context");
      context.drawImage(element, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      // One byte per pixel, in a string: an array of four numbers per pixel takes a minute to come out of the page.
      let pixels = "";
      for (let at = 0; at < data.length; at += 4)
        pixels += (data[at] ?? 0) > 128 ? "1" : "0";
      return { width: canvas.width, height: canvas.height, pixels };
    },
  );
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let at = 0; at < pixels.length; at += 1)
    if (pixels[at] === "0") rgba.fill(0, at * 4, at * 4 + 3);
  return jsQR(rgba, width, height)?.data;
}

/** The two images WeChat may save, drawn from the code of the seed: a tall JPEG, and a PNG with no ground. */
const VARIANTS = {
  "a tall JPEG": { mimeType: "image/jpeg", name: "code.jpg", extra: 700 },
  "a PNG with a transparent ground": {
    mimeType: "image/png",
    name: "code.png",
    extra: 0,
  },
} as const;

async function drawVariant(
  image: Locator,
  { mimeType, name, extra }: (typeof VARIANTS)[keyof typeof VARIANTS],
) {
  const url = await image.evaluate(
    (element: HTMLImageElement, [type, more]) => {
      const canvas = document.createElement("canvas");
      canvas.width = element.naturalWidth;
      canvas.height = element.naturalHeight + more;
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("no 2d context");
      if (type === "image/jpeg") {
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(element, 0, more / 2);
      if (type === "image/png") {
        const drawn = context.getImageData(0, 0, canvas.width, canvas.height);
        for (let at = 0; at < drawn.data.length; at += 4)
          if ((drawn.data[at] ?? 0) > 128) drawn.data[at + 3] = 0;
        context.putImageData(drawn, 0, 0);
      }
      return canvas.toDataURL(type);
    },
    [mimeType, extra] as const,
  );
  return {
    name,
    mimeType,
    buffer: Buffer.from(url.slice(url.indexOf(",") + 1), "base64"),
  };
}

/** The image as the browser has it, loaded. */
async function loaded(image: Locator): Promise<Locator> {
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(
      () =>
        image.evaluate(
          (element: HTMLImageElement) =>
            element.complete && element.naturalWidth > 0,
        ),
      { timeout: FIRST_VISIT_MS },
    )
    .toBe(true);
  return image;
}

const qrOnWeb = (page: Page) =>
  page.getByRole("main").getByRole("img", { name: "WeChat QR code" });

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

test.describe("the contact channels through the admin and the web @local", () => {
  test.describe.configure({ timeout: 240_000 });

  let admin: Page;
  /** The settings before the first test, and the bytes of the QR code, to put back after each. */
  let original: Settings;
  let originalQr: Buffer;

  /** Everything but the image, whose key changes with each upload. */
  const comparable = ({
    channels,
    openingMessages,
    address,
    mapEmbedUrl,
    replyHours,
  }: Settings) =>
    JSON.stringify({
      channels,
      openingMessages,
      address,
      mapEmbedUrl,
      replyHours,
    });

  async function restore(request: APIRequestContext): Promise<void> {
    await admin.setViewportSize(DESKTOP);
    const current = await openForm(admin);
    const sameQr = current.wechatQr?.key === original.wechatQr?.key;
    if (sameQr && comparable(current) === comparable(original)) return;
    for (const channel of Object.keys(FIELDS) as Channel[]) {
      const { value, isEnabled } = original.channels[channel];
      await turn(admin, channel, true);
      await field(admin, FIELDS[channel][1]).fill(value ?? "");
      await turn(admin, channel, isEnabled);
    }
    for (const language of Object.keys(LANGUAGES) as Language[]) {
      await openTab(admin, language);
      await field(admin, "Tin nhắn").fill(original.openingMessages[language]);
    }
    await field(admin, "Địa chỉ").fill(original.address ?? "");
    await field(admin, "Vị trí trên bản đồ").fill(original.mapEmbedUrl ?? "");
    await admin
      .getByRole("combobox", { name: "Từ" })
      .selectOption(original.replyHours?.from ?? "");
    await admin
      .getByRole("combobox", { name: "Đến" })
      .selectOption(original.replyHours?.to ?? "");
    if (!sameQr)
      await upload(admin, {
        name: "original.jpg",
        mimeType: "image/jpeg",
        buffer: originalQr,
      });
    const saved = await save(admin);
    expect(comparable(saved)).toBe(comparable(original));
    // The same picture under a new key: what the next test compares with.
    original = saved;
    await withinDeadline(async () => {
      const { html } = await htmlOf(request, "/en/contact");
      expect(html).toContain(`wa.me/${original.channels.whatsapp.value}`);
      expect(html).toContain(original.wechatQr?.key);
    });
  }

  test.beforeAll(async ({ browser, request }) => {
    test.setTimeout(240_000);
    admin = await openAdmin(browser);
    original = await openForm(admin);
    const answer = await admin.request.get(
      `/api/v1/media/${original.wechatQr?.key}.jpg`,
    );
    expect(answer.status()).toBe(200);
    originalQr = await answer.body();
    // The dev server builds each page on its first visit, and may have asked for the settings before the api was up: it
    // then shows its defaults for 60 seconds at most (NFR6 of PCAR-8). Neither is part of the 30 seconds.
    for (const path of PAGES)
      await expect
        .poll(async () => (await htmlOf(request, path)).html, {
          timeout: 90_000,
          intervals: [1_000, 5_000],
        })
        .toContain(`wa.me/${original.channels.whatsapp.value}`);
  });

  test.afterEach(async ({ request }) => {
    await restore(request);
  });

  test.afterAll(async () => {
    await admin.context().close();
  });

  test("AC22 a new WhatsApp number, and Zalo and WeChat off, then on again, show everywhere on the web within 30 seconds", async ({
    page,
    request,
    browser,
    baseURL,
  }) => {
    const { value: oldNumber } = original.channels.whatsapp;
    const { value: zalo } = original.channels.zalo;
    await openForm(admin);
    await field(admin, "WhatsApp, +").fill(NEW_WHATSAPP);
    await field(admin, "Gọi điện, +").fill(NEW_PHONE);
    await turn(admin, "zalo", false);
    await turn(admin, "wechat", false);
    await save(admin);

    // Every page: the footer, the call to action, the contact bar, the Contact page, and the head.
    await withinDeadline(async () => {
      for (const path of PAGES) {
        const { html } = await htmlOf(request, path);
        expect(html, path).toContain(`https://wa.me/${NEW_WHATSAPP}`);
        expect(html, path).not.toContain(`wa.me/${oldNumber}`);
        expect(html, path).not.toContain("https://zalo.me/");
      }
    });
    for (const path of FORM_PAGES) {
      const link = await formLinkOf(browser, baseURL ?? "", path);
      expect(link?.split("?")[0], path).toBe(`https://wa.me/${NEW_WHATSAPP}`);
    }
    const { html } = await htmlOf(request, "/en/contact");
    expect(nodeOf(graphOf(html), "Organization")).toMatchObject({
      telephone: `+${NEW_PHONE}`,
    });

    await page.setViewportSize(PHONE);
    await page.goto(ROUTE_PAGE);
    const names = ["WhatsApp", "KakaoTalk", "LINE", "Messenger", "Call"];
    await expect(footerLinks(page)).toHaveText(names);
    const cta = page.getByRole("region", {
      name: "Ready to book? Message us.",
      exact: true,
    });
    await expect(cta.getByRole("link")).toHaveText(names);
    const bar = page.getByRole("navigation", { name: "Contact", exact: true });
    await expect(bar.getByRole("link")).toHaveText([
      "WhatsApp",
      "Messenger",
      "KakaoTalk",
      "LINE",
      "Call",
    ]);
    await page.goto("/en/contact");
    const cards = page
      .getByRole("main")
      .getByRole("region", { name: "Chat apps and phone" })
      .getByRole("listitem");
    await expect(cards).toHaveCount(5);
    await expect(qrOnWeb(page)).toHaveCount(0);

    // Zalo keeps its number while it is off, and both come back to the web.
    await openForm(admin);
    await expect(field(admin, "Zalo, +")).toHaveValue(zalo ?? "");
    await expect(field(admin, "Zalo, +")).toBeDisabled();
    await turn(admin, "zalo", true);
    await turn(admin, "wechat", true);
    await save(admin);
    await withinDeadline(async () => {
      await page.goto("/en/contact");
      await expect(cards).toHaveCount(7, { timeout: 1000 });
      await expect(footerLinks(page)).toHaveText(
        [
          "WhatsApp",
          "KakaoTalk",
          "LINE",
          "WeChat",
          "Zalo",
          "Messenger",
          "Call",
        ],
        { timeout: 1000 },
      );
    });
    await expect(qrOnWeb(page)).toHaveCount(1);
  });

  for (const [name, variant] of Object.entries(VARIANTS)) {
    test(`AC24 ${name} shows whole on the web, and the image a browser downloads says what the original does`, async ({
      page,
    }) => {
      await openForm(admin);
      const before = await loaded(
        admin.getByRole("img", { name: "Ảnh xem trước" }),
      );
      const content = await decode(before);
      expect(content).toBeTruthy();
      const file = await drawVariant(before, variant);
      const ratio = await before.evaluate(
        (image: HTMLImageElement, extra) =>
          image.naturalWidth / (image.naturalHeight + extra),
        variant.extra,
      );

      await upload(admin, file);
      const saved = await save(admin);

      const key = saved.wechatQr?.key ?? "";
      expect(key).not.toBe(original.wechatQr?.key);
      await withinDeadline(async () => {
        await page.goto("/en/contact");
        await expect(qrOnWeb(page)).toHaveAttribute("src", new RegExp(key), {
          timeout: 1000,
        });
      });
      expect(await page.evaluate(() => window.devicePixelRatio)).toBe(1);
      const code = await loaded(qrOnWeb(page));
      expect(await decode(code)).toBe(content);
      // Not cut: its box has the shape of the image that was uploaded.
      const box = await code.evaluate(
        (image: HTMLImageElement) => image.clientWidth / image.clientHeight,
      );
      expect(box).toBeCloseTo(ratio, 1);
    });
  }

  test("AC24 the web has only the ID and Copy ID once the image is taken away", async ({
    page,
  }) => {
    await openForm(admin);
    await admin.getByRole("button", { name: "Gỡ", exact: true }).click();
    await save(admin);

    await withinDeadline(async () => {
      await page.goto("/en/contact");
      await expect(qrOnWeb(page)).toHaveCount(0, { timeout: 1000 });
    });
    const card = page
      .getByRole("main")
      .getByRole("listitem")
      .filter({ has: page.getByRole("button", { name: "Copy ID" }) });
    await expect(card).toContainText("WeChat");
    await expect(
      card.getByText(original.channels.wechat.value ?? "", { exact: true }),
    ).toBeVisible();
    await expect(admin.getByText("Chưa có mã QR")).toBeVisible();
  });

  test("AC25 a new French message is in the channel buttons of /fr within 30 seconds, and in no other language", async ({
    page,
  }) => {
    await openForm(admin);
    await openTab(admin, "fr");
    await field(admin, "Tin nhắn").fill("Bonjour {brand}, une voiture ?");
    const message = await admin
      .getByRole("tabpanel")
      .getByText(/^Bonjour [^{]+, une voiture \?$/)
      .innerText();
    await save(admin);

    const text = `text=${encodeURIComponent(message)}`;
    await withinDeadline(async () => {
      await page.goto("/fr");
      const hrefs = await hrefsOf(footerLinks(page));
      expect(hrefs.filter((href) => href.includes(text))).toHaveLength(2);
      expect(
        hrefs.some((href) => href.endsWith(`/?${encodeURIComponent(message)}`)),
      ).toBe(true);
    });
    await page.goto("/en");
    expect((await hrefsOf(footerLinks(page))).join()).not.toContain("Bonjour");
  });

  test("AC32 the embed code pasted is saved as its URL alone, which the form and the web show", async ({
    request,
  }) => {
    const url =
      "https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d3826!2d107.58!3d16.46";
    await openForm(admin);
    await field(admin, "Vị trí trên bản đồ").fill(
      `<iframe src="${url}" width="600" height="450" style="border:0;" allowfullscreen="" loading="lazy"></iframe>`,
    );
    // Enter saves from the field itself, before it is left.
    const saved = admin.waitForResponse(
      (response) => response.request().method() === "PUT",
    );
    await field(admin, "Vị trí trên bản đồ").press("Enter");

    expect(((await (await saved).json()) as Settings).mapEmbedUrl).toBe(url);
    await expect(field(admin, "Vị trí trên bản đồ")).toHaveValue(url);
    expect((await openForm(admin)).mapEmbedUrl).toBe(url);
    await withinDeadline(async () => {
      expect((await htmlOf(request, "/en/contact")).html).toContain(
        "!2d107.58!3d16.46",
      );
    });
  });

  test("AC27 the form fits 390 px in the 6 languages of the message, with no cut text and targets of 44 px", async () => {
    await admin.setViewportSize(PHONE);
    await openForm(admin);
    for (const language of Object.keys(LANGUAGES) as Language[]) {
      await test.step(language, async () => {
        await openTab(admin, language);
        expect(await overflows(admin)).toBe(false);
        expect(await textsCut(admin)).toEqual([]);
        expect(await smallControls(admin)).toEqual([]);
      });
    }
    // With every kind of error in the page too.
    await field(admin, "WhatsApp, +").fill("");
    await field(admin, "LINE").fill("@");
    await field(admin, "Vị trí trên bản đồ").fill("x");
    await admin.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(admin.getByRole("alert")).toBeFocused();
    expect(await overflows(admin)).toBe(false);
    expect(await textsCut(admin)).toEqual([]);
  });

  for (const width of [768, 320]) {
    test(`AC27 the form fits ${width} px, with no cut text`, async () => {
      await admin.setViewportSize({ width, height: 844 });
      await openForm(admin);
      expect(await overflows(admin)).toBe(false);
      expect(await textsCut(admin)).toEqual([]);
    });
  }

  test("AC30 the web keeps its channels when a save has no account of the admin", async ({
    request,
  }) => {
    const answer = await request.put(`${localAdminUrl()}${API_PATH}`, {
      data: { version: 0 },
    });

    expect(answer.status()).toBe(401);
    const { html } = await htmlOf(request, "/en/contact");
    expect(html).toContain(`wa.me/${original.channels.whatsapp.value}`);
    expect(comparable(await openForm(admin))).toBe(comparable(original));
  });
});
