import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Page } from '@playwright/test';

// The checks of the languages and the accessibility of a page (AC33 and AC34 of Epic PCAR-52, AC13 of Epic PCAR-104):
// the strings of the messages of the web, every text of a page, a pass of the keyboard with its focus rings, the touch
// targets on a phone, and the font files a page loads. routes-accessibility.spec.ts and day-trips-accessibility.spec.ts
// run them on the pages of their Epic.

/** --tap-min of tokens.css: the smallest touch target on a phone (NFR24, NFR25 of PCAR-8). */
export const TAP_MIN = 44;

export type MessageTree = { [key: string]: string | MessageTree };

/** The messages of a language, from `messages/<locale>.json` of the web in `webDir`. */
export function readMessages(webDir: string, locale: string): MessageTree {
  return JSON.parse(
    readFileSync(join(webDir, 'messages', `${locale}.json`), 'utf8'),
  ) as MessageTree;
}

/** Every leaf of a tree of messages, as `Namespace.key` and its string. */
export function leaves(tree: MessageTree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : leaves(value, `${prefix}${key}.`),
  );
}

/** A message as the page shows it: the tags of rich text, such as `<accent>`, dropped. */
export const plain = (text: string) => text.replace(/<\/?[a-z]+>/g, '');

/**
 * Every text of the page, hidden lists and the closed menu included, and every name, alternative and hint the page
 * sets in an attribute. The wordmark is left out: the brand reads the same in every language, and its last word, on its
 * own, is also a word of the English pages.
 */
export function textsOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const values: string[] = [document.title];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement?.tagName;
      if (parent === 'SCRIPT' || parent === 'STYLE') continue;
      if (node.parentElement?.closest('.ld-wordmark')) continue;
      const text = node.textContent?.trim();
      if (text) values.push(text);
    }
    for (const attribute of ['aria-label', 'alt', 'placeholder', 'title']) {
      for (const element of document.querySelectorAll(`[${attribute}]`)) {
        const value = element.getAttribute(attribute)?.trim();
        if (value) values.push(value);
      }
    }
    for (const element of document.querySelectorAll('h1, h2, h3, p, li, label, button, a')) {
      values.push(element.textContent?.trim() ?? '');
    }
    return values;
  });
}

/** A control of the page, as a keyboard pass or a probe of touch targets reports it. */
export interface Control {
  readonly id: string;
  readonly name: string;
}

const CONTROLS =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';

/**
 * The outline and the box-shadow of a control and of its four nearest ancestors, where a ring may be drawn: the active
 * element of the page, or the control of that `data-pcar95` mark. Null when there is none, or the body has the focus.
 */
function ringStylesOf(
  page: Page,
  id: string | null,
): Promise<(Control & { styles: string[] }) | null> {
  return page.evaluate((mark) => {
    const element =
      mark === null ? document.activeElement : document.querySelector(`[data-pcar95="${mark}"]`);
    if (!element || element === document.body) return null;
    const styles: string[] = [];
    for (
      let node: Element | null = element, depth = 0;
      node && depth < 5;
      node = node.parentElement, depth += 1
    ) {
      const style = getComputedStyle(node);
      styles.push(
        `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}|${style.boxShadow}`,
      );
    }
    return {
      id: element.getAttribute('data-pcar95') ?? `untagged ${element.tagName}`,
      name: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 60),
      styles,
    };
  }, id);
}

/**
 * Tabs through the whole page from its top, and returns each control that took the focus, with whether a ring showed
 * on it or on one of its four nearest ancestors: their `outline` or `box-shadow` differ from the same styles once the
 * focus has left. Then every visible control of the page that the keyboard never reached. A group of radios is one stop
 * of Tab, at the radio chosen, and the arrows move inside it: its other radios are not missing.
 */
export async function keyboardPass(
  page: Page,
): Promise<{ withoutRing: Control[]; unreached: Control[] }> {
  await page.evaluate((selector) => {
    document.querySelectorAll(selector).forEach((element, index) => {
      element.setAttribute('data-pcar95', String(index));
    });
  }, CONTROLS);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  const seen: (Control & { styles: string[] })[] = [];
  for (let step = 0; step < 300; step += 1) {
    await page.keyboard.press('Tab');
    const current = await ringStylesOf(page, null);
    if (current === null) break;
    // Tab moves through the parts of a date and time field, which stays the active element meanwhile.
    if (seen.at(-1)?.id === current.id) continue;
    if (seen.some((entry) => entry.id === current.id)) break;
    seen.push(current);
  }

  // The same styles with the focus gone, and the pointer away, so its hover plays no part.
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const withoutRing: Control[] = [];
  for (const entry of seen) {
    const blurred = await ringStylesOf(page, entry.id);
    if (blurred === null || blurred.styles.every((style, index) => style === entry.styles[index])) {
      withoutRing.push({ id: entry.id, name: entry.name });
    }
  }

  const reached = new Set(seen.map((entry) => entry.id));
  const visible = await page.evaluate((selector) => {
    return [...document.querySelectorAll(selector)]
      .filter((element) => {
        if (element.closest('[inert], [hidden], nextjs-portal')) return false;
        if ((element as HTMLButtonElement).disabled) return false;
        if (element.matches('input[type="radio"]:not(:checked)')) return false;
        const box = element.getBoundingClientRect();
        return (
          box.width > 0 && box.height > 0 && element.checkVisibility({ visibilityProperty: true })
        );
      })
      .map((element) => ({
        id: element.getAttribute('data-pcar95') ?? '',
        name: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 60),
      }));
  }, CONTROLS);
  return { withoutRing, unreached: visible.filter((control) => !reached.has(control.id)) };
}

/**
 * Every visible control of the page whose touch target is under 44 px in width or height: the larger of its own box,
 * the box of its ::before or ::after (where a control widens its target), and the label it sits in.
 */
export function smallTargets(page: Page): Promise<(Control & { width: number; height: number })[]> {
  return page.evaluate(
    ([selector, min]) => {
      const sizeOf = (element: Element) => {
        const box = element.getBoundingClientRect();
        let width = box.width;
        let height = box.height;
        for (const pseudo of ['::before', '::after']) {
          const style = getComputedStyle(element, pseudo);
          if (style.content === 'none' || style.display === 'none') continue;
          width = Math.max(width, parseFloat(style.width) || 0);
          height = Math.max(height, parseFloat(style.height) || 0);
        }
        const label = element.closest('label');
        if (label) {
          const own = label.getBoundingClientRect();
          width = Math.max(width, own.width);
          height = Math.max(height, own.height);
        }
        return { width: Math.round(width), height: Math.round(height) };
      };
      return [...document.querySelectorAll(selector)]
        .filter((element) => {
          if (element.closest('[inert], [hidden], nextjs-portal')) return false;
          const box = element.getBoundingClientRect();
          return (
            box.width > 0 && box.height > 0 && element.checkVisibility({ visibilityProperty: true })
          );
        })
        .map((element) => ({
          id: element.getAttribute('data-pcar95') ?? element.tagName,
          name: (element.getAttribute('aria-label') ?? element.textContent ?? '')
            .trim()
            .slice(0, 60),
          ...sizeOf(element),
        }))
        .filter((target) => target.width < min || target.height < min);
    },
    [CONTROLS, TAP_MIN] as const,
  );
}

/**
 * The font files a page loads that are not files of Zalando Sans, the one family of the web (AC16 of PCAR-8): on /ko,
 * /zh and /ja none, as their text uses the fonts of the system. It also returns how many files of Zalando Sans the CSS
 * of the page has, so a test can tell an empty list from a page whose fonts it could not read.
 */
export async function fontFilesBesidesZalando(
  page: Page,
  url: string,
): Promise<{ zalandoFiles: number; others: string[] }> {
  const fontFiles: string[] = [];
  const listener = (response: { url(): string; request(): { resourceType(): string } }) => {
    if (response.request().resourceType() === 'font')
      fontFiles.push(new URL(response.url()).pathname);
  };
  page.on('response', listener);
  await page.goto(url);
  const zalandoFiles = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.styleSheets].flatMap((sheet) =>
      [...sheet.cssRules]
        .filter((rule) => rule instanceof CSSFontFaceRule)
        .filter((face) => /Zalando Sans/.test(face.style.getPropertyValue('font-family')))
        .flatMap((face) =>
          [...face.style.getPropertyValue('src').matchAll(/url\("?([^")]+)"?\)/g)].map(
            (match) => new URL(match[1] ?? '', sheet.href ?? location.href).pathname,
          ),
        ),
    );
  });
  page.off('response', listener);
  return {
    zalandoFiles: zalandoFiles.length,
    others: fontFiles.filter((file) => !zalandoFiles.includes(file)),
  };
}

/** A text of the page, and what cuts it, what it spills out of, or the text it lies over. */
export interface CutText {
  readonly text: string;
  readonly by: string;
}

/**
 * Every text of `<main>`, or of the element of `root`, that does not read whole (NFR11 of PCAR-140). It reaches past the edge of a box that hides what
 * overflows, past a box with a border or a background, as the text of a box of a fixed height does, or past the edge of
 * the screen; or it lies over another text. In a row that scrolls sideways, a text counts inside its card only.
 */
export function cutTexts(page: Page, root = 'main'): Promise<CutText[]> {
  return page.evaluate((selector) => {
    const TRANSPARENT = 'rgba(0, 0, 0, 0)';
    const main = document.querySelector(selector);
    if (!main) throw new Error(`the page has no ${selector}`);

    const texts: { text: string; rects: DOMRect[]; by: string }[] = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      const holder = node.parentElement;
      if (!text || !holder?.checkVisibility({ visibilityProperty: true })) continue;
      // A text for screen readers only, such as "(opens in a new tab)", shows nowhere.
      if (getComputedStyle(holder).clipPath === 'inset(50%)') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const lineHeight = parseFloat(getComputedStyle(holder).lineHeight) || Infinity;
      // The box of a line of text is as tall as the font, which may be taller than its line; and 1px for the rounding.
      const rects = [...range.getClientRects()]
        .filter((rect) => rect.width > 2)
        .map((rect) => {
          const over = Math.max(0, (rect.height - lineHeight) / 2) + 1;
          return new DOMRect(rect.x + 1, rect.y + over, rect.width - 2, rect.height - 2 * over);
        });
      if (rects.length === 0) continue;
      const left = Math.min(...rects.map((rect) => rect.left));
      const right = Math.max(...rects.map((rect) => rect.right));
      const top = Math.min(...rects.map((rect) => rect.top));
      const bottom = Math.max(...rects.map((rect) => rect.bottom));

      let by = '';
      let scrolls = false;
      for (let box: Element | null = holder; box && box !== main; box = box.parentElement) {
        const style = getComputedStyle(box);
        if (style.display === 'inline' || style.display === 'contents') continue;
        if (['auto', 'scroll'].includes(style.overflowX) && box.scrollWidth > box.clientWidth) {
          scrolls = true;
          break;
        }
        const shows =
          style.overflow !== 'visible' ||
          style.backgroundColor !== TRANSPARENT ||
          parseFloat(style.borderTopWidth) > 0;
        const edge = box.getBoundingClientRect();
        if (
          shows &&
          (left < edge.left || right > edge.right || top < edge.top || bottom > edge.bottom)
        ) {
          by = `${box.tagName.toLowerCase()}.${box.className}`;
          break;
        }
      }
      const screen = document.documentElement.clientWidth;
      if (by === '' && !scrolls && (left < 0 || right > screen)) by = 'the screen';
      texts.push({ text: text.slice(0, 60), rects, by });
    }

    return texts.flatMap(({ text, rects, by }, index) => {
      const under = texts.find(
        (other, at) =>
          at !== index &&
          rects.some((a) =>
            other.rects.some(
              (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
            ),
          ),
      );
      const cut = by || (under ? `the text "${under.text}"` : '');
      return cut === '' ? [] : [{ text, by: cut }];
    });
  }, root);
}

/** The boxes of `<main>` that scroll sideways, by the id of their section, or their own class outside a section. */
export function sidewaysScrollers(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('main *')]
      .filter(
        (element) =>
          element.checkVisibility() &&
          element.scrollWidth > element.clientWidth + 1 &&
          ['auto', 'scroll'].includes(getComputedStyle(element).overflowX),
      )
      .map((element) => element.closest('section[id]')?.id ?? element.className),
  );
}
