import { type BrowserContext } from '@playwright/test';

// No E2E of the web sends anything to Google (PCAR-43, as the owner chose on 2026-12-08). The web this machine runs for
// the tests has the fake IDs of GA4 and Google Ads of project.yaml, G-TEST000000 and AW-000000000, which belong to no
// property, and an environment may get real ones. So every context of every test answers here each request to a host
// of Google, gtag.js with an empty script: the commands the web pushes stay in window.dataLayer for a test to read, and
// no hit leaves the machine. A spec takes its `test` from ./fixtures.ts, and newEngineContext of ./engines.ts stubs the
// contexts it makes.

/** The hosts of Google the Google tag reaches, with every country domain of google.<TLD>. */
const GOOGLE_HOST =
  /(^|\.)(google|googletagmanager|google-analytics|doubleclick|googleadservices|googlesyndication)\.[a-z.]+$/;

/** The URL of gtag.js, the script the loader of the web inserts. */
export const GTAG_SCRIPT = /^https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=/;

/** Whether a URL is on a host of Google. */
export function isGoogle(url: string): boolean {
  return GOOGLE_HOST.test(new URL(url).hostname);
}

/** Answers every request of the context to a host of Google here: gtag.js with an empty script, any other with 204. */
export async function stubGoogle(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => GOOGLE_HOST.test(url.hostname),
    (route) =>
      GTAG_SCRIPT.test(route.request().url())
        ? route.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
        : route.fulfill({ status: 204 }),
  );
}
