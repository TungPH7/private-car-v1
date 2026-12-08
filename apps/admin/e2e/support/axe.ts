import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';

// axe-core in a real browser (AC27): the contrast of the text needs the CSS and the layout that jsdom does not compute.
// Only the WCAG 2.0 and 2.1 rules of levels A and AA, like the E2E of the web (apps/web/e2e/support/axe.ts).
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** Runs axe on the page as it is now, for the WCAG 2.0 and 2.1 rules of levels A and AA. */
export function scanWcag(page: Page) {
  return new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
}
