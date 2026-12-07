import { afterEach, expect, test, vi } from 'vitest';

import { configureLoggerSink, logger, resetLoggerSink } from '~/lib/logger/app-logger';
import { createBufferSink } from '~/lib/logger/logger';

// `logger` (singleton) được tạo với minLevel theo NODE_ENV. Trong test NODE_ENV='test' → minLevel='warn',
// nên dùng `logger.warn`/`error` để vượt gate (info/debug bị bỏ — đúng thiết kế).
afterEach(() => {
  resetLoggerSink();
  vi.unstubAllEnvs();
});

test('configureLoggerSink chuyển hướng output của logger sang sink mới (giữ bindings)', () => {
  const buffer = createBufferSink();
  configureLoggerSink(buffer);
  logger.warn('routed', { k: 1 });
  expect(buffer.records).toHaveLength(1);
  expect(buffer.records[0]?.message).toBe('routed');
  // `app` binding (folder 18) vẫn được gắn dù đã đổi sink → chứng minh `logger` KHÔNG bị tạo lại.
  expect(buffer.records[0]?.fields).toMatchObject({ app: 'tungph7-web', k: 1 });
});

test('resetLoggerSink khôi phục sink mặc định (console) → buffer không còn nhận', () => {
  const buffer = createBufferSink();
  configureLoggerSink(buffer);
  resetLoggerSink();
  logger.warn('after-reset');
  expect(buffer.records).toHaveLength(0);
});

// The level comes from `process.env.NODE_ENV`, which Next inlines in the client bundle: the logger runs in the browser
// too, and t3-env, which builds on Zod, may not reach the client (AC39, NFR4 of PCAR-8).
async function freshLoggerIn(nodeEnv: string) {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.resetModules();
  const appLogger = await import('~/lib/logger/app-logger');
  const buffer = createBufferSink();
  appLogger.configureLoggerSink(buffer);
  return { logger: appLogger.logger, buffer };
}

test('in development the logger keeps debug records', async () => {
  const { logger: devLogger, buffer } = await freshLoggerIn('development');

  devLogger.debug('dev-detail');

  expect(buffer.records.map((record) => record.message)).toEqual(['dev-detail']);
});

test('in production the logger drops debug records and keeps info', async () => {
  const { logger: prodLogger, buffer } = await freshLoggerIn('production');

  prodLogger.debug('dropped');
  prodLogger.info('kept');

  expect(buffer.records.map((record) => record.message)).toEqual(['kept']);
});
