import { test as base } from '@playwright/test';

import { stubGoogle } from './google';

/**
 * The `test` of every E2E of the web: the context of each test, and so its `page`, answers the requests to Google here
 * before the test opens anything (./google.ts, PCAR-43).
 */
export const test = base.extend({
  // The second argument is `use` of Playwright, named so the rules of React hooks do not take it for one.
  context: async ({ context }, provide) => {
    await stubGoogle(context);
    await provide(context);
  },
});
