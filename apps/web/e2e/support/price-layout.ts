import { type Page } from '@playwright/test';

// How the prices of a page lie on the screen (AC3 of Epic PCAR-140). It finds a price by its text, a number, a no-break
// space and "VND", not by its class, so it reads a block the same once the block has other markup.

/** A price of the page, as the browser draws it. */
export interface PriceOnPage {
  /** "1,300,000 VND", with the characters of the page. */
  readonly text: string;
  /** The H2 of the section it is in, or "" in none. */
  readonly section: string;
  /** Whether "VND" is under the number, rather than on its line. */
  readonly unitUnder: boolean;
  /** Whether the number is on one line. */
  readonly numberWhole: boolean;
  /** What it does not fit in: the ancestors it reaches out of, up to its card or its list item, or `<main>`. */
  readonly outOf: readonly string[];
  /** The text of another price it lies over, or "". */
  readonly over: string;
}

/** Every price of `<main>`, in the order of the page, hidden ones left out. */
export function pricesOf(page: Page): Promise<PriceOnPage[]> {
  return page.evaluate(() => {
    const PRICE = /\d[\d.,\u202f]*\u00a0VND/g;
    const main = document.querySelector('main');
    if (!main) return [];

    /** The innermost elements with a whole price in their text. */
    const holders = [...main.querySelectorAll('*')].filter(
      (element) =>
        element.checkVisibility() &&
        (element.textContent ?? '').search(PRICE) !== -1 &&
        ![...element.children].some((child) => (child.textContent ?? '').search(PRICE) !== -1),
    );

    /** The range over the characters `from`–`to` of the text of an element, across its text nodes. */
    const rangeOf = (element: Element, from: number, to: number): Range => {
      const range = document.createRange();
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let start = 0;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const length = node.textContent?.length ?? 0;
        if (from >= start && from < start + length) range.setStart(node, from - start);
        if (to > start && to <= start + length) range.setEnd(node, to - start);
        start += length;
      }
      return range;
    };

    const found = holders.flatMap((element) =>
      [...(element.textContent ?? '').matchAll(PRICE)].map(({ 0: text, index }) => {
        const unitAt = index + text.length - 3;
        const number = rangeOf(element, index, unitAt - 1);
        const unit = rangeOf(element, unitAt, unitAt + 3).getBoundingClientRect();
        const box = number.getBoundingClientRect();
        const lines = new Set([...number.getClientRects()].map((rect) => Math.round(rect.top)));

        const outOf: string[] = [];
        for (let parent: Element | null = element; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          if (style.display !== 'inline' && style.display !== 'contents') {
            const outer = parent.getBoundingClientRect();
            const left = outer.left + parseFloat(style.paddingLeft);
            const right = outer.right - parseFloat(style.paddingRight);
            if (
              Math.min(box.left, unit.left) < left - 0.5 ||
              Math.max(box.right, unit.right) > right + 0.5 ||
              Math.max(box.bottom, unit.bottom) > outer.bottom + 0.5
            ) {
              outOf.push(`${parent.tagName.toLowerCase()}.${parent.className}`);
            }
          }
          if (parent.matches('main, article, li')) break;
        }

        return {
          text,
          section: element.closest('section')?.querySelector('h2')?.textContent ?? '',
          unitUnder: unit.top >= box.top + box.height / 2,
          numberWhole: lines.size === 1,
          outOf,
          rects: [box, unit],
        };
      }),
    );

    return found.map(({ rects, ...price }, index) => ({
      ...price,
      over:
        found.find(
          (other, at) =>
            at !== index &&
            rects.some((a) =>
              other.rects.some(
                (b) =>
                  a.left < b.right - 0.5 &&
                  b.left < a.right - 0.5 &&
                  a.top < b.bottom - 0.5 &&
                  b.top < a.bottom - 0.5,
              ),
            ),
        )?.text ?? '',
    }));
  });
}

/** How far the page scrolls sideways, in pixels. */
export function sidewaysScroll(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}
