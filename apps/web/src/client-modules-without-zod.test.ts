import { expect, test, vi } from 'vitest';

// No chunk of the client may hold Zod (AC39 and NFR4 of PCAR-8, "CSS và JS phía khách của web" of its plan): Zod checks
// the responses of the api and the variables of the environment on the server only. Both Zod and t3-env, which builds
// on Zod, fail to load here, so a client module that reaches either of them, even through a type import written
// `import { type … }` that still runs its module under `verbatimModuleSyntax`, fails this test.
vi.mock('zod', () => {
  throw new Error('zod is server-only in the web');
});
vi.mock('@t3-oss/env-nextjs', () => {
  throw new Error('t3-env builds on zod, so it is server-only in the web');
});
// next/font is a build-time transform of Next (SWC), which Vitest does not run: the global error page loads the font
// module, so the stub hands back a font for each call.
vi.mock('next/font/google', () => ({
  Zalando_Sans: () => ({
    className: 'font-zalando-sans',
    variable: '--font-zalando-sans',
    style: {},
  }),
}));

const USE_CLIENT_DIRECTIVE = /^\s*['"]use client['"]/;

const sources = import.meta.glob<string>(
  ['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!./testing/**'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);
const modules = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!./testing/**']);

const clientModules = Object.keys(sources)
  .filter((path) => USE_CLIENT_DIRECTIVE.test(sources[path] ?? ''))
  .sort();

test('the web has client modules to check', () => {
  expect(clientModules).toContain('./features/site/components/mobile-menu.tsx');
});

test.each(clientModules)('the client module %s loads without zod', async (path) => {
  const load = modules[path];
  if (load === undefined) throw new Error(`no module at ${path}`);

  await expect(load()).resolves.toBeDefined();
});
