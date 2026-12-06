import { afterEach, expect, test, vi } from 'vitest';
import { z } from 'zod';

afterEach(() => {
  z.config({ jitless: false });
});

test('turns off the JIT of zod, which the CSP of the admin forbids (no unsafe-eval)', async () => {
  vi.resetModules();
  await import('./zod');

  expect(z.config().jitless).toBe(true);
});

test('zod still parses with the JIT off', async () => {
  vi.resetModules();
  await import('./zod');
  const schema = z.object({ webUrl: z.string() });

  expect(schema.parse({ webUrl: 'https://example.test' })).toEqual({
    webUrl: 'https://example.test',
  });
  expect(schema.safeParse({ webUrl: 1 }).success).toBe(false);
});
