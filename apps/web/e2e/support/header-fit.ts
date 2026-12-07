import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

// Whether the header of the web fits a narrow screen (PCAR-22, review of PR #37): with the menu button, the wordmark,
// the language button, "Chat with us" and "Open menu" once needed about 336 px, so at 320 px the last button stuck out
// of the glass and the page scrolled sideways.

/** The narrowest layout width the web supports. */
export const NARROWEST = { width: 320, height: 640 };

/** The six languages of the web, in the order of the language list. */
export const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;

/** The name of "Open menu" in a language, from the messages of the web. */
export function openMenuName(locale: (typeof LOCALES)[number]): string {
  const webDir = dirname(test.info().project.testDir);
  const messages = JSON.parse(readFileSync(join(webDir, 'messages', `${locale}.json`), 'utf8')) as {
    Header: { openMenu: string };
  };
  return messages.Header.openMenu;
}

/**
 * Checks that the page does not scroll sideways and that every control of the header the user can reach, links and
 * buttons, lies inside the pill of glass. Role queries leave out the closed mobile menu and the closed language list.
 */
export async function expectHeaderInsideGlass(page: Page, label: string) {
  // The widths of the text are those of the web font, once it has loaded.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const scroll = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scroll.scrollWidth, `${label}: the page scrolls sideways`).toBeLessThanOrEqual(
    scroll.clientWidth,
  );

  const banner = page.getByRole('banner');
  const glass = await banner.boundingBox();
  expect(glass, `${label}: the header`).not.toBeNull();
  if (!glass) return;

  const controls = await banner.getByRole('link').or(banner.getByRole('button')).all();
  expect(controls.length, `${label}: the controls of the header`).toBeGreaterThanOrEqual(3);
  for (const control of controls) {
    const name = (await control.getAttribute('aria-label')) ?? (await control.innerText()).trim();
    const box = await control.boundingBox();
    expect(box, `${label}: ${name}`).not.toBeNull();
    if (!box) continue;
    expect(box.x, `${label}: ${name} starts before the glass`).toBeGreaterThanOrEqual(glass.x);
    expect(box.x + box.width, `${label}: ${name} ends after the glass`).toBeLessThanOrEqual(
      glass.x + glass.width,
    );
    expect(box.y, `${label}: ${name} above the glass`).toBeGreaterThanOrEqual(glass.y);
    expect(box.y + box.height, `${label}: ${name} under the glass`).toBeLessThanOrEqual(
      glass.y + glass.height,
    );
  }
}
