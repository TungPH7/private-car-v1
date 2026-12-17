import { expect } from '@playwright/test';

import { test } from './support/fixtures';
import { STUB_SITE_PORTS } from './support/stub-site';

// The workers of Playwright run spec files at the same time: two stub sites on the same ports fail with EADDRINUSE, and
// the result of the suite then hangs on the order of the workers (PCAR-98).
test.describe('the ports of the stub sites', () => {
  test('PCAR-98 gives the stub site of each spec file ports no other stub site uses', () => {
    const owners = new Map<number, string>();
    const shared: string[] = [];
    for (const [spec, ports] of Object.entries(STUB_SITE_PORTS)) {
      for (const port of [ports.web, ports.api]) {
        const owner = owners.get(port);
        if (owner === undefined) owners.set(port, spec);
        else shared.push(`${port}: ${owner} and ${spec}`);
      }
    }

    expect(shared).toEqual([]);
  });
});
