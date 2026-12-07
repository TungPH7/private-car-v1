import { afterEach, expect, test, vi } from 'vitest';

import {
  configureAnalytics,
  createBufferAnalyticsSink,
  identify,
  resetAnalytics,
  track,
} from '~/lib/analytics/analytics';

afterEach(() => {
  resetAnalytics();
  vi.unstubAllEnvs();
});

test('track routes to the configured sink with name / properties / timestamp', () => {
  const sink = createBufferAnalyticsSink();
  configureAnalytics(sink, { now: () => 5 });
  track('product_created', { id: 'p1' });
  expect(sink.events[0]).toEqual({
    name: 'product_created',
    properties: { id: 'p1' },
    timestamp: 5,
  });
});

test('identify routes the user to the sink', () => {
  const sink = createBufferAnalyticsSink();
  configureAnalytics(sink);
  identify({ id: 'u1', traits: { plan: 'pro' } });
  expect(sink.users[0]?.id).toBe('u1');
});

test('filter drops sampled-out events', () => {
  const sink = createBufferAnalyticsSink();
  configureAnalytics(sink, { filter: (event) => event.name !== 'ignored' });
  track('kept');
  track('ignored');
  expect(sink.events).toHaveLength(1);
  expect(sink.events[0]?.name).toBe('kept');
});

test('reset returns to a no-op sink', () => {
  const sink = createBufferAnalyticsSink();
  configureAnalytics(sink);
  resetAnalytics();
  vi.unstubAllEnvs();
  track('after');
  expect(sink.events).toHaveLength(0);
});

// The default sink comes from `process.env.NODE_ENV`, which Next inlines in the client bundle: t3-env, which builds on
// Zod, may not reach the client (AC39, NFR4 of PCAR-8).
async function freshAnalyticsIn(nodeEnv: string) {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.resetModules();
  const analytics = await import('~/lib/analytics/analytics');
  const appLogger = await import('~/lib/logger/app-logger');
  const records: string[] = [];
  appLogger.configureLoggerSink({ write: (record) => records.push(record.message) });
  return { analytics, records };
}

test('in development the default sink logs each event', async () => {
  const { analytics, records } = await freshAnalyticsIn('development');

  analytics.track('cta_clicked');

  expect(records).toEqual(['analytics.track']);
});

test('in production the default sink drops every event until a vendor is configured', async () => {
  const { analytics, records } = await freshAnalyticsIn('production');

  analytics.track('cta_clicked');

  expect(records).toEqual([]);
});
