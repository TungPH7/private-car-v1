import {
  type Browser,
  type BrowserContext,
  chromium,
  firefox,
  type HTTPCredentials,
  type Page,
  type ViewportSize,
  webkit,
} from '@playwright/test';

import { stubGoogle } from './google';

// The three engines of AC7 of PCAR-8: Chromium, Firefox and WebKit, the engine of Safari and of every browser on an
// iPhone. Playwright sets the engine of a whole worker only (`test.use({ browserName })` must be top-level or in the
// config), so a test of AC7 launches its engine itself, with the options of its project.

export const ENGINES = { chromium, firefox, webkit } as const;
export type Engine = keyof typeof ENGINES;

export interface EngineContextOptions {
  viewport: ViewportSize;
  baseURL?: string;
  /** The basic auth of the project: Playwright takes a list here too, and playwright.config.ts gives one at most. */
  httpCredentials?: HTTPCredentials | HTTPCredentials[];
  /** The language of the browser, such as ko-KR: the date and time fields draw their values in it. */
  locale?: string;
  /** The browser it says it is, such as Safari on an iPhone: the web reads it for LINE (AC14 of PCAR-152). */
  userAgent?: string;
}

/**
 * A context of a browser that `ENGINES[engine].launch()` started, with the base URL and the basic auth of a project.
 *
 * The project gives the basic auth of an environment with the origin of the web, so no other host gets it. WebKit drops
 * such `httpCredentials` when the origin has the default port, as https://<host> of Development has, and the page
 * answers 401. So credentials with an origin go on the requests to that origin only, as an Authorization header, in
 * every engine alike; credentials with no origin stay with the browser.
 *
 * As the context of the `test` of ./fixtures.ts, it answers the requests to Google here (./google.ts, PCAR-43).
 */
export async function newEngineContext(
  browser: Browser,
  { viewport, baseURL, httpCredentials, locale, userAgent }: EngineContextOptions,
): Promise<BrowserContext> {
  const [credentials, ...others] = [httpCredentials ?? []].flat();
  if (others.length > 0)
    throw new Error('newEngineContext takes one basic auth, not a list of them');
  const origin = credentials?.origin;
  const context = await browser.newContext({
    viewport,
    ...(baseURL ? { baseURL } : {}),
    ...(locale ? { locale } : {}),
    ...(userAgent ? { userAgent } : {}),
    ...(credentials && !origin ? { httpCredentials: credentials } : {}),
  });
  await stubGoogle(context);
  if (credentials && origin) {
    const { username, password } = credentials;
    const authorization = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
    await context.route(
      (url) => url.origin === new URL(origin).origin,
      (route) => route.continue({ headers: { ...route.request().headers(), authorization } }),
    );
  }
  return context;
}

/** Every error of the console and every uncaught error of a page, from now on. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}
