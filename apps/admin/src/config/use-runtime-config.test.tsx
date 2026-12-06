import { renderHook, waitFor } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '@/testing/msw/server';
import { createTestQueryClient } from '@/testing/render';

import { RUNTIME_CONFIG_PATH } from './runtime-config';
import { useWebUrl } from './use-runtime-config';

function wrapper({ children }: PropsWithChildren) {
  return <QueryClientProvider client={createTestQueryClient()}>{children}</QueryClientProvider>;
}

describe('useWebUrl', () => {
  it('gives the home of the web of the same environment, for "View on web" (AC11)', async () => {
    server.use(
      http.get(`*${RUNTIME_CONFIG_PATH}`, () =>
        HttpResponse.json({ webUrl: 'https://private-car-v1-dev.ao.t2g.io.vn' }),
      ),
    );

    const { result } = renderHook(() => useWebUrl(), { wrapper });

    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).toBe('https://private-car-v1-dev.ao.t2g.io.vn'));
  });
});
