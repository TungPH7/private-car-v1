import { renderHook, waitFor } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { SITE_SETTINGS } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { createTestQueryClient } from '@/testing/render';

import {
  DEFAULT_BRAND_NAME,
  getSiteSettings,
  siteSettingsKeys,
  useBrandName,
  useHolidayTheme,
} from './get-site-settings';

function wrapperWith(queryClient = createTestQueryClient()) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function answerSiteSettings(body: Record<string, unknown>, status = 200) {
  server.use(http.get('*/v1/site-settings', () => HttpResponse.json(body, { status })));
}

describe('getSiteSettings', () => {
  it('reads the brand name and the holiday theme of GET /api/v1/site-settings', async () => {
    const settings = await getSiteSettings();

    expect(settings).toEqual({
      brandName: 'Lantern Drivers',
      holidayTheme: 'default',
      updatedAt: '2026-12-05T03:42:00Z',
    });
  });

  it('rejects a body without a brand name', async () => {
    answerSiteSettings({ ...SITE_SETTINGS, brandName: '' });

    await expect(getSiteSettings()).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('useBrandName', () => {
  it('gives the brand name of the api, for the wordmark of the sidebar', async () => {
    answerSiteSettings({ ...SITE_SETTINGS, brandName: 'Lantern Drivers Hội An' });

    const { result } = renderHook(() => useBrandName(), { wrapper: wrapperWith() });

    await waitFor(() => expect(result.current).toBe('Lantern Drivers Hội An'));
  });

  it('gives the default brand name while the api has not answered', () => {
    const { result } = renderHook(() => useBrandName(), { wrapper: wrapperWith() });

    expect(result.current).toBe(DEFAULT_BRAND_NAME);
  });

  it('keeps the default brand name when the api fails', async () => {
    answerSiteSettings({ title: 'Not Found' }, 404);
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useBrandName(), { wrapper: wrapperWith(queryClient) });

    await waitFor(() =>
      expect(queryClient.getQueryState(siteSettingsKeys.all)?.status).toBe('error'),
    );
    expect(result.current).toBe(DEFAULT_BRAND_NAME);
    expect(DEFAULT_BRAND_NAME).toBe('Lantern Drivers');
  });
});

describe('useHolidayTheme', () => {
  it('gives the holiday theme of the api', async () => {
    answerSiteSettings({ ...SITE_SETTINGS, holidayTheme: 'christmas' });

    const { result } = renderHook(() => useHolidayTheme(), { wrapper: wrapperWith() });

    await waitFor(() => expect(result.current).toBe('christmas'));
  });

  it('gives Default for a theme the admin has no tokens for', async () => {
    answerSiteSettings({ ...SITE_SETTINGS, holidayTheme: 'lunar-new-year' });
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useHolidayTheme(), { wrapper: wrapperWith(queryClient) });

    await waitFor(() =>
      expect(queryClient.getQueryState(siteSettingsKeys.all)?.status).toBe('success'),
    );
    expect(result.current).toBe('default');
  });

  it('gives Default while the api has not answered', () => {
    const { result } = renderHook(() => useHolidayTheme(), { wrapper: wrapperWith() });

    expect(result.current).toBe('default');
  });
});
