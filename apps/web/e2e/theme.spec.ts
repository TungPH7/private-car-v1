import { expect, type Page } from '@playwright/test';

import { test } from './support/fixtures';

// The light and dark theme of the web (Story PCAR-21 of PCAR-8, USR-HOME01.4 and USR-HOME01.20): the page follows the
// theme of the device from its first frame (AC18), and keeps the choice of the visitor across a reload and other pages
// (AC19), in localStorage and never in a cookie (NFR20). Only a real browser runs the blocking script of next-themes and
// paints the tokens, so these tests read the DOM and the computed colours there.

/** The background of `body` in each mode, from tokens.css (--bg). */
const LIGHT_BACKGROUND = 'rgb(244, 248, 252)';
const DARK_BACKGROUND = 'rgb(11, 18, 32)';

/**
 * Records `data-mode` on `<html>` at the moment the header, the first content of the page, enters the DOM, before the
 * browser can paint it. A page that set the theme only after that, such as from a React effect, would show one frame
 * in the wrong theme: that is the flash AC18 forbids.
 */
async function watchFirstContent(page: Page) {
  await page.addInitScript(() => {
    const record = window as unknown as { __modeAtFirstContent?: string | null };
    const observer = new MutationObserver(() => {
      if (document.querySelector('header')) {
        record.__modeAtFirstContent = document.documentElement.getAttribute('data-mode');
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  });
}

/** What the browser was about to paint in one frame: the mode, the colour scheme of the root, and the content. */
type PaintedFrame = {
  mode: string | null;
  colorScheme: string;
  hasHeader: boolean;
  background: string;
};

/**
 * Records, in every animation frame until the page shows its header, the state the browser paints in that frame. A
 * `requestAnimationFrame` callback runs right before the frame is painted, so a frame with no `data-mode`, or with a
 * light colour scheme on a dark page, is a frame the visitor saw: a blank white canvas or the content in the light
 * theme. The 404 page needs this: Next sends it as an error document with an empty body, which the browser fills in
 * with a client render, so a check at the moment the header enters the DOM would miss the frames before it.
 *
 * A frame is kept only when it differs from the one before, so a cold dev server, which can take seconds to compile
 * the page, records a few states and not thousands of frames.
 */
async function watchPaintedFrames(page: Page) {
  await page.addInitScript(() => {
    const record = window as unknown as { __paintedFrames?: PaintedFrame[] };
    const frames: PaintedFrame[] = [];
    record.__paintedFrames = frames;
    const tick = () => {
      const root = document.documentElement;
      const frame: PaintedFrame = {
        mode: root.getAttribute('data-mode'),
        colorScheme: getComputedStyle(root).colorScheme,
        hasHeader: document.querySelector('header') !== null,
        background: document.body ? getComputedStyle(document.body).backgroundColor : '',
      };
      if (JSON.stringify(frame) !== JSON.stringify(frames.at(-1))) frames.push(frame);
      if (!frame.hasHeader) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** The frames recorded by watchPaintedFrames, once the page has painted its header (a cold dev server is slow). */
async function paintedFrames(page: Page): Promise<PaintedFrame[]> {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as unknown as { __paintedFrames?: PaintedFrame[] }).__paintedFrames?.some(
              (frame) => frame.hasHeader,
            ) ?? false,
        ),
      { timeout: 30_000 },
    )
    .toBe(true);
  return page.evaluate(
    () => (window as unknown as { __paintedFrames?: PaintedFrame[] }).__paintedFrames ?? [],
  );
}

/** Every frame painted the mode, from the first, and the first frame with content painted its background. */
function expectEveryFrameIn(frames: PaintedFrame[], mode: 'light' | 'dark', background: string) {
  expect(frames.length).toBeGreaterThan(0);
  expect(frames.map((frame) => `${frame.mode} ${frame.colorScheme}`)).toEqual(
    frames.map(() => `${mode} ${mode}`),
  );
  expect(frames.find((frame) => frame.hasHeader)?.background).toBe(background);
}

/** The mode recorded by watchFirstContent; undefined until the header of the new page is in the DOM. */
const modeAtFirstContent = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __modeAtFirstContent?: string | null }).__modeAtFirstContent,
  );

const bodyBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

const themeSwitch = (page: Page, name = 'Theme') =>
  page.getByRole('contentinfo').getByRole('group', { name });

/**
 * Waits until React has hydrated the page, so a click reaches its handler: the theme switch presses the stored choice,
 * or Same as device, only from hydration on. A cold dev server can show the HTML of the server for seconds before that.
 */
async function waitForHydration(page: Page) {
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout: 30_000,
  });
}

/** Opens a page and waits until it responds to clicks. */
async function openPage(page: Page, path: string) {
  await page.goto(path);
  await waitForHydration(page);
}

test.describe('AC18 the theme of the device, from the first frame', () => {
  test.describe('on a dark device', () => {
    test.use({ colorScheme: 'dark' });

    test('AC18 shows the dark theme from the first frame when the visitor has chosen nothing', async ({
      page,
    }) => {
      await watchFirstContent(page);
      await page.goto('/en');

      await expect.poll(() => modeAtFirstContent(page)).toBe('dark');
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND);
      await expect(
        themeSwitch(page).getByRole('button', { name: 'Same as device' }),
      ).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
    });
  });

  test.describe('on a light device', () => {
    test.use({ colorScheme: 'light' });

    test('AC18 shows the light theme from the first frame when the visitor has chosen nothing', async ({
      page,
    }) => {
      await watchFirstContent(page);
      await page.goto('/en');

      await expect.poll(() => modeAtFirstContent(page)).toBe('light');
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
      expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND);
      await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
    });
  });
});

// The 404 page (USR-ERR01): Next answers it with an error document, `<html id="__next_error__">` with an empty body and
// none of the HTML of the layout, which the browser then renders from the data of the page. It must still paint the
// right theme from its first frame, the blank one before that render included (QA of PCAR-21).
test.describe('AC18 the theme of the 404 page, from the first frame', () => {
  test.describe('on a dark device', () => {
    test.use({ colorScheme: 'dark' });

    test('AC18 paints the 404 page dark from the first frame when the visitor has chosen nothing', async ({
      page,
    }) => {
      await watchPaintedFrames(page);
      const response = await page.goto('/vi/khong-co');

      expect(response?.status()).toBe(404);
      expectEveryFrameIn(await paintedFrames(page), 'dark', DARK_BACKGROUND);
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND);
    });

    test('AC18 paints the 404 page light from the first frame when the visitor chose Light', async ({
      page,
    }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Light' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

      await watchPaintedFrames(page);
      await page.goto('/en/khong-co');

      expectEveryFrameIn(await paintedFrames(page), 'light', LIGHT_BACKGROUND);
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
    });
  });

  test.describe('on a light device', () => {
    test.use({ colorScheme: 'light' });

    test('AC18 paints the 404 page light from the first frame when the visitor has chosen nothing', async ({
      page,
    }) => {
      await watchPaintedFrames(page);
      await page.goto('/en/khong-co');

      expectEveryFrameIn(await paintedFrames(page), 'light', LIGHT_BACKGROUND);
    });

    test('AC18 paints the 404 page dark from the first frame when the visitor chose Dark', async ({
      page,
    }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Dark' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');

      await watchPaintedFrames(page);
      await page.goto('/vi/khong-co');

      expectEveryFrameIn(await paintedFrames(page), 'dark', DARK_BACKGROUND);
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    });
  });
});

test.describe('AC19 the choice of the visitor stays', () => {
  test.describe('on a light device', () => {
    test.use({ colorScheme: 'light' });

    test('AC19 keeps Dark after a reload, on another language and on another page', async ({
      page,
    }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Dark' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(themeSwitch(page).getByRole('button', { name: 'Dark' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      await watchFirstContent(page);
      await page.reload();
      await expect.poll(() => modeAtFirstContent(page)).toBe('dark');
      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND);
      await waitForHydration(page);

      // Another language, through the language switcher, which loads the page in full.
      await page.getByRole('button', { name: 'Language: English' }).click();
      await page.getByRole('link', { name: /Tiếng Việt/ }).click();
      await expect(page).toHaveURL(/\/vi$/);
      await expect.poll(() => modeAtFirstContent(page)).toBe('dark');
      await expect(
        themeSwitch(page, 'Giao diện').getByRole('button', { name: 'Tối' }),
      ).toHaveAttribute('aria-pressed', 'true');

      // Another page: the 404 page keeps the choice from its first frame (its own tests are under AC18 above).
      await watchPaintedFrames(page);
      await page.goto('/vi/khong-co');
      expectEveryFrameIn(await paintedFrames(page), 'dark', DARK_BACKGROUND);
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND);
    });

    test('AC19 switches with the header button and keeps the choice', async ({ page }) => {
      await openPage(page, '/en');
      await page.getByRole('banner').getByRole('button', { name: 'Switch to dark mode' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(
        page.getByRole('banner').getByRole('button', { name: 'Switch to light mode' }),
      ).toBeVisible();

      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(themeSwitch(page).getByRole('button', { name: 'Dark' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    test('AC19 keeps the choice in localStorage, with no cookie', async ({ page, context }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Dark' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');

      expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
      expect(await context.cookies()).toEqual([]);
    });
  });

  test.describe('on a dark device', () => {
    test.use({ colorScheme: 'dark' });

    test('AC19 keeps Light over a dark device after a reload', async ({ page }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Light' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

      await watchFirstContent(page);
      await page.reload();
      await expect.poll(() => modeAtFirstContent(page)).toBe('light');
      expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND);
      await expect(themeSwitch(page).getByRole('button', { name: 'Light' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    test('AC19 goes back to the theme of the device with Same as device, and keeps it', async ({
      page,
    }) => {
      await openPage(page, '/en');
      await themeSwitch(page).getByRole('button', { name: 'Light' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

      await themeSwitch(page).getByRole('button', { name: 'Same as device' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');

      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
      await expect(
        themeSwitch(page).getByRole('button', { name: 'Same as device' }),
      ).toHaveAttribute('aria-pressed', 'true');
    });
  });
});

test.describe('NFR25 the touch targets of the theme switch on mobile', () => {
  /** --tap-min of tokens.css: the smallest touch target NFR25 allows on mobile. */
  const TAP_MIN = 44;

  test('NFR25 each button of the theme switch has a touch target of 44 × 44 px at 390 px, apart from its neighbours', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPage(page, '/en');
    const group = themeSwitch(page);
    // The indicator of `next dev` floats over the page in a local run and is no part of the site: it would take the
    // probes below.
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
    // In the middle of the viewport, so the probes below, which reach past the edge of the switch, stay on screen.
    await group.evaluate((element) => {
      element.scrollIntoView({ block: 'center' });
    });

    // The touch target of a button is its own box, or its ::before when that is larger: centred on the button, as
    // `translate: -50% -50%` places it. jsdom has no layout, so only a browser can measure it.
    const targets = await group.getByRole('button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const box = button.getBoundingClientRect();
        const before = getComputedStyle(button, '::before');
        const width = Math.max(box.width, parseFloat(before.width) || 0);
        const height = Math.max(box.height, parseFloat(before.height) || 0);
        const centreX = box.left + box.width / 2;
        const centreY = box.top + box.height / 2;
        return {
          name: button.getAttribute('aria-label') ?? '',
          left: centreX - width / 2,
          right: centreX + width / 2,
          top: centreY - height / 2,
          bottom: centreY + height / 2,
        };
      }),
    );

    expect(targets.map((target) => target.name)).toEqual(['Light', 'Dark', 'Same as device']);
    for (const target of targets) {
      expect(target.right - target.left, target.name).toBeGreaterThanOrEqual(TAP_MIN);
      expect(target.bottom - target.top, target.name).toBeGreaterThanOrEqual(TAP_MIN);
    }
    // Neighbouring targets may touch but not overlap.
    targets.slice(1).forEach((current, index) => {
      const previous = targets[index];
      expect(current.left, `${previous?.name} and ${current.name}`).toBeGreaterThanOrEqual(
        previous?.right ?? Number.POSITIVE_INFINITY,
      );
    });

    // A tap anywhere in the target reaches that button and no other: probe its four corners and its centre.
    for (const target of targets) {
      const inset = 1;
      const points: [number, number][] = [
        [target.left + inset, target.top + inset],
        [target.right - inset, target.top + inset],
        [target.left + inset, target.bottom - inset],
        [target.right - inset, target.bottom - inset],
        [(target.left + target.right) / 2, (target.top + target.bottom) / 2],
      ];
      const hits = await page.evaluate(
        (probes) =>
          probes.map(([x, y]) => {
            const hit = document.elementFromPoint(x, y);
            // The label of the button hit, or the tag of what took the tap instead.
            return (
              hit?.closest('button')?.getAttribute('aria-label') ??
              hit?.tagName.toLowerCase() ??
              null
            );
          }),
        points,
      );
      expect(hits, target.name).toEqual(points.map(() => target.name));
    }
  });
});
