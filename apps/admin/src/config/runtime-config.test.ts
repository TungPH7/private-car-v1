import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { logger } from '@/lib/logger/app-logger';
import type { Logger } from '@/lib/logger/logger';
import { server } from '@/testing/msw/server';

import { loadRuntimeConfig, RUNTIME_CONFIG_PATH } from './runtime-config';

// /runtime-config.json is written by Caddy in the image from WEB_PUBLIC_URL, and by the dev server from the same
// variable (plan of PCAR-8, API Contract "Cấu hình lúc chạy của admin"). A missing variable gives an empty webUrl.
function serveRuntimeConfig(response: () => Response) {
  server.use(http.get(`*${RUNTIME_CONFIG_PATH}`, response));
}

describe('loadRuntimeConfig', () => {
  // The warnings go to the console in the app; here they are only counted.
  let warn: MockInstance<Logger['warn']>;
  beforeEach(() => {
    warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
  });

  it('returns the URL of the web of the same environment', async () => {
    serveRuntimeConfig(() =>
      HttpResponse.json({ webUrl: 'https://private-car-v1-dev.ao.t2g.io.vn' }),
    );

    const config = await loadRuntimeConfig();

    expect(config.webUrl).toBe('https://private-car-v1-dev.ao.t2g.io.vn');
  });

  it('returns no URL when the variable is not set, so the "View on web" button hides', async () => {
    serveRuntimeConfig(() => HttpResponse.json({ webUrl: '' }));

    const config = await loadRuntimeConfig();

    expect(config.webUrl).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('returns no URL and warns when the file has the wrong shape', async () => {
    serveRuntimeConfig(() => HttpResponse.json({ webUrl: 42 }));

    const config = await loadRuntimeConfig();

    expect(config.webUrl).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
  });

  it('returns no URL when webUrl is not an http(s) URL, so the button never gets a javascript: link', async () => {
    serveRuntimeConfig(() => HttpResponse.json({ webUrl: 'javascript:alert(1)' }));

    const config = await loadRuntimeConfig();

    expect(config.webUrl).toBeNull();
  });

  it('returns no URL when the file is not JSON', async () => {
    serveRuntimeConfig(() => new HttpResponse('<!doctype html>', { status: 200 }));

    const config = await loadRuntimeConfig();

    expect(config.webUrl).toBeNull();
  });

  it('returns no URL and warns when the server answers with an error', async () => {
    serveRuntimeConfig(() => new HttpResponse(null, { status: 503 }));

    const config = await loadRuntimeConfig();

    expect(config.webUrl).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
  });

  it('returns no URL when the request fails on the network', async () => {
    serveRuntimeConfig(() => HttpResponse.error());

    const config = await loadRuntimeConfig();

    expect(config.webUrl).toBeNull();
  });
});
