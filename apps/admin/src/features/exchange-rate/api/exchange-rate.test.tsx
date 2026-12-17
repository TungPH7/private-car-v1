import { renderHook, waitFor } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/api-error';
import { EXCHANGE_RATE } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { createTestQueryClient } from '@/testing/render';

import {
  exchangeRateKeys,
  getExchangeRate,
  isExchangeRateConflict,
  isVndPerUsdRefused,
  saveExchangeRate,
  type ExchangeRate,
  useSaveExchangeRate,
} from './exchange-rate';

// The exchange rate of the admin (API Contract "Tỷ giá" of docs/specs/PCAR-52/plan.md), with exchange-rate:manage.

function wrapperWith(queryClient = createTestQueryClient()) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function httpError(status: number, code?: string, details?: unknown) {
  return new ApiError({ kind: 'http', status, code, message: 'refused', details });
}

describe('getExchangeRate', () => {
  it('reads the rate in use, its version and when it was saved', async () => {
    expect(await getExchangeRate()).toEqual(EXCHANGE_RATE);
  });

  it('reads no rate as null', async () => {
    server.use(
      http.get('*/v1/admin/exchange-rate', () =>
        HttpResponse.json({ ...EXCHANGE_RATE, vndPerUsd: null }),
      ),
    );

    expect((await getExchangeRate()).vndPerUsd).toBeNull();
  });

  it('refuses an answer that is not the contract', async () => {
    server.use(
      http.get('*/v1/admin/exchange-rate', () =>
        HttpResponse.json({ ...EXCHANGE_RATE, vndPerUsd: 26000.5 }),
      ),
    );

    await expect(getExchangeRate()).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('saveExchangeRate', () => {
  it('sends the rate and the version the page read, and reads the saved rate back', async () => {
    const sent = vi.fn();
    server.use(
      http.put('*/v1/admin/exchange-rate', async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json({
          vndPerUsd: 25000,
          version: 4,
          updatedAt: '2026-12-17T03:42:00Z',
        });
      }),
    );

    const saved = await saveExchangeRate({ vndPerUsd: 25000, version: 3 });

    expect(sent).toHaveBeenCalledWith({ vndPerUsd: 25000, version: 3 });
    expect(saved).toEqual({ vndPerUsd: 25000, version: 4, updatedAt: '2026-12-17T03:42:00Z' });
  });

  it('AC45 sends null, not an empty body, to clear the rate', async () => {
    const sent = vi.fn();
    server.use(
      http.put('*/v1/admin/exchange-rate', async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json({
          vndPerUsd: null,
          version: 4,
          updatedAt: '2026-12-17T03:42:00Z',
        });
      }),
    );

    await saveExchangeRate({ vndPerUsd: null, version: 3 });

    expect(sent).toHaveBeenCalledWith({ vndPerUsd: null, version: 3 });
  });
});

describe('useSaveExchangeRate', () => {
  it('puts the saved rate in the cache, so the page shows it and its new version', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData<ExchangeRate>(exchangeRateKeys.all, EXCHANGE_RATE);
    const { result } = renderHook(() => useSaveExchangeRate(), {
      wrapper: wrapperWith(queryClient),
    });

    result.current.mutate({ vndPerUsd: 25000, version: 3 });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(queryClient.getQueryData(exchangeRateKeys.all)).toEqual({
      vndPerUsd: 25000,
      version: 4,
      updatedAt: '2026-12-17T03:42:00Z',
    });
  });
});

describe('the refusals of a save', () => {
  it('tells a 409 OPTIMISTIC_LOCK_CONFLICT: the rate was saved elsewhere since the page read it', () => {
    expect(isExchangeRateConflict(httpError(409, 'OPTIMISTIC_LOCK_CONFLICT'))).toBe(true);
    expect(isExchangeRateConflict(httpError(409, 'ROUTE_ORDER_STALE'))).toBe(false);
    expect(isExchangeRateConflict(httpError(400, 'OPTIMISTIC_LOCK_CONFLICT'))).toBe(false);
    expect(isExchangeRateConflict(new Error('offline'))).toBe(false);
  });

  it('AC45 tells a 400 VALIDATION_FAILED on the field vndPerUsd', () => {
    const body = { code: 'VALIDATION_FAILED', errors: [{ field: 'vndPerUsd', message: 'x' }] };

    expect(isVndPerUsdRefused(httpError(400, 'VALIDATION_FAILED', body))).toBe(true);
  });

  it('does not take another 400 for a refusal of the field', () => {
    expect(
      isVndPerUsdRefused(
        httpError(400, 'VALIDATION_FAILED', {
          code: 'VALIDATION_FAILED',
          errors: [{ field: 'version', message: 'x' }],
        }),
      ),
    ).toBe(false);
    expect(isVndPerUsdRefused(httpError(400, 'MALFORMED_REQUEST', { code: 'X' }))).toBe(false);
    expect(isVndPerUsdRefused(httpError(400, 'VALIDATION_FAILED', 'not json'))).toBe(false);
    expect(isVndPerUsdRefused(new Error('offline'))).toBe(false);
  });
});
