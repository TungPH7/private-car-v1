// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// register() checks the env of the server when it starts (NFR15 of PCAR-8, plan: Environment Variables). Next only
// logs an error thrown there and keeps serving 500 on every path, so without SITE_URL the process exits instead: the web
// does not start, and the deployer sees it at once. The node environment, since t3-env reads no server variable where
// there is a window; pino is swapped for a buffer, so the test reads what the server logs.

const records: { level: string; msg: string; fields: Record<string, unknown> }[] = [];

vi.mock('~/lib/logger/pino-sink', () => ({
  pinoSink: {
    write: ({
      level,
      message,
      fields,
    }: {
      level: string;
      message: string;
      fields: Record<string, unknown>;
    }) => records.push({ level, msg: message, fields }),
  },
}));

beforeEach(() => {
  vi.resetModules();
  records.length = 0;
  vi.stubEnv('NEXT_RUNTIME', 'nodejs');
  vi.stubEnv('API_URL', 'https://api.example.test');
  vi.stubEnv('SITE_URL', 'https://site.example.test');
  vi.stubEnv('REVALIDATE_SECRET', 'a'.repeat(32));
  vi.stubEnv('GA4_MEASUREMENT_ID', '');
  vi.stubEnv('GOOGLE_ADS_ID', '');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

function spyOnExit() {
  return vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
}

test('starts when the env is well formed', async () => {
  const exit = spyOnExit();
  const { register } = await import('~/instrumentation');

  await register();

  expect(exit).not.toHaveBeenCalled();
  expect(records.filter(({ level }) => level === 'warn' || level === 'error')).toEqual([]);
});

test('exits with code 1 when SITE_URL is missing', async () => {
  vi.stubEnv('SITE_URL', '');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const exit = spyOnExit();
  const { register } = await import('~/instrumentation');

  await register();

  expect(exit).toHaveBeenCalledWith(1);
  expect(records).toContainEqual(expect.objectContaining({ level: 'error', msg: 'env.invalid' }));
});

test('starts, and logs an ERROR, without the webhook secret', async () => {
  vi.stubEnv('REVALIDATE_SECRET', '');
  const exit = spyOnExit();
  const { register } = await import('~/instrumentation');

  await register();

  expect(exit).not.toHaveBeenCalled();
  expect(records).toContainEqual(
    expect.objectContaining({
      level: 'error',
      msg: 'env.revalidate_secret_unusable',
      fields: expect.objectContaining({ variable: 'REVALIDATE_SECRET' }) as unknown,
    }),
  );
});

test('starts, and logs a WARN, with a malformed GA4 ID', async () => {
  vi.stubEnv('GA4_MEASUREMENT_ID', 'UA-12345-1');
  const exit = spyOnExit();
  const { register } = await import('~/instrumentation');

  await register();

  expect(exit).not.toHaveBeenCalled();
  expect(records).toContainEqual(
    expect.objectContaining({
      level: 'warn',
      msg: 'env.malformed_ignored',
      fields: expect.objectContaining({ variable: 'GA4_MEASUREMENT_ID' }) as unknown,
    }),
  );
});
