// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { requestTime } from '~/lib/date/request-time';

// The clock of a request (AC7 of Epic PCAR-154).

const connection = vi.hoisted(() => vi.fn<() => Promise<void>>());
vi.mock('next/server', () => ({ connection }));

describe('requestTime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-30T03:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the clock once the request is there, not before', async () => {
    connection.mockImplementation(() => {
      vi.setSystemTime(new Date('2027-01-01T03:00:00Z'));
      return Promise.resolve();
    });

    expect(await requestTime()).toBe(Date.parse('2027-01-01T03:00:00Z'));
  });
});
