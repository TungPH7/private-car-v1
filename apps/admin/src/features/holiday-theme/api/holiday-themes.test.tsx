import { renderHook, waitFor } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it } from 'vitest';

import {
  siteSettingsKeys,
  type SiteSettings,
  useHolidayTheme,
} from '@/features/site-settings/api/get-site-settings';
import { HOLIDAY_THEMES, SITE_SETTINGS } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { createTestQueryClient } from '@/testing/render';

import {
  getHolidayThemes,
  holidayThemesKeys,
  selectHolidayTheme,
  useApplyHolidayTheme,
  useHolidayThemes,
} from './holiday-themes';

function wrapperWith(queryClient = createTestQueryClient()) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function answerThemes(body: JsonBodyType, status = 200) {
  server.use(http.get('*/v1/holiday-themes', () => HttpResponse.json(body, { status })));
}

describe('getHolidayThemes', () => {
  it('reads the catalog of GET /api/v1/holiday-themes', async () => {
    await expect(getHolidayThemes()).resolves.toEqual(HOLIDAY_THEMES);
  });

  it('orders the themes by position', async () => {
    answerThemes([...HOLIDAY_THEMES].reverse());

    const themes = await getHolidayThemes();

    expect(themes.map((theme) => theme.code)).toEqual(['default', 'christmas']);
  });

  it('leaves out a theme the admin has no tokens for', async () => {
    answerThemes([
      ...HOLIDAY_THEMES,
      { code: 'lunar-new-year', group: 'HOLIDAY', position: 3, active: false },
    ]);

    const themes = await getHolidayThemes();

    expect(themes.map((theme) => theme.code)).toEqual(['default', 'christmas']);
  });

  it('rejects a theme of an unknown group', async () => {
    answerThemes([{ ...HOLIDAY_THEMES[0], group: 'SEASON' }]);

    await expect(getHolidayThemes()).rejects.toMatchObject({ kind: 'validation' });
  });
});

describe('selectHolidayTheme', () => {
  it('sends the code with PUT /api/v1/site-settings/holiday-theme and reads when it was saved', async () => {
    let body: unknown;
    server.use(
      http.put('*/v1/site-settings/holiday-theme', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ code: 'christmas', changedAt: '2026-12-08T07:00:00.123456Z' });
      }),
    );

    const selection = await selectHolidayTheme('christmas');

    expect(body).toEqual({ code: 'christmas' });
    expect(selection).toEqual({ code: 'christmas', changedAt: '2026-12-08T07:00:00.123456Z' });
  });

  it('rejects an answer without the time of the save', async () => {
    server.use(
      http.put('*/v1/site-settings/holiday-theme', () =>
        HttpResponse.json({ code: 'christmas', changedAt: 'yesterday' }),
      ),
    );

    await expect(selectHolidayTheme('christmas')).rejects.toMatchObject({ kind: 'validation' });
  });

  it('gives the status and code of a refusal of the api', async () => {
    server.use(
      http.put('*/v1/site-settings/holiday-theme', () =>
        HttpResponse.json({ status: 403, code: 'ACCESS_DENIED' }, { status: 403 }),
      ),
    );

    await expect(selectHolidayTheme('christmas')).rejects.toMatchObject({
      status: 403,
      code: 'ACCESS_DENIED',
    });
  });
});

describe('useHolidayThemes', () => {
  it('gives the themes the admin can show', async () => {
    const { result } = renderHook(() => useHolidayThemes(), { wrapper: wrapperWith() });

    await waitFor(() => expect(result.current.data).toEqual(HOLIDAY_THEMES));
  });
});

describe('useApplyHolidayTheme', () => {
  it('moves "in use" to the saved theme and writes it into the cached site settings', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(holidayThemesKeys.all, HOLIDAY_THEMES);
    queryClient.setQueryData(siteSettingsKeys.all, {
      brandName: SITE_SETTINGS.brandName,
      holidayTheme: 'default',
      updatedAt: SITE_SETTINGS.updatedAt,
    });
    const { result } = renderHook(() => useApplyHolidayTheme(), {
      wrapper: wrapperWith(queryClient),
    });

    const selection = await result.current.mutateAsync('christmas');

    expect(selection.code).toBe('christmas');
    expect(
      queryClient
        .getQueryData<typeof HOLIDAY_THEMES>(holidayThemesKeys.all)
        ?.map(({ code, active }) => [code, active]),
    ).toEqual([
      ['default', false],
      ['christmas', true],
    ]);
    expect(queryClient.getQueryData<SiteSettings>(siteSettingsKeys.all)).toMatchObject({
      holidayTheme: 'christmas',
      updatedAt: selection.changedAt,
    });
  });

  it('asks the api again for the site settings when it had none, so the admin still changes', async () => {
    server.use(
      http.get('*/v1/site-settings', () => HttpResponse.json({}, { status: 404 }), { once: true }),
    );
    const queryClient = createTestQueryClient();
    const { result } = renderHook(
      () => ({ holiday: useHolidayTheme(), apply: useApplyHolidayTheme() }),
      { wrapper: wrapperWith(queryClient) },
    );
    await waitFor(() =>
      expect(queryClient.getQueryState(siteSettingsKeys.all)?.status).toBe('error'),
    );
    server.use(
      http.get('*/v1/site-settings', () =>
        HttpResponse.json({ ...SITE_SETTINGS, holidayTheme: 'christmas' }),
      ),
    );

    await result.current.apply.mutateAsync('christmas');

    await waitFor(() => expect(result.current.holiday).toBe('christmas'));
  });

  it('leaves the theme in use when the api refuses', async () => {
    server.use(
      http.put('*/v1/site-settings/holiday-theme', () =>
        HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }),
      ),
    );
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(holidayThemesKeys.all, HOLIDAY_THEMES);
    const { result } = renderHook(() => useApplyHolidayTheme(), {
      wrapper: wrapperWith(queryClient),
    });

    await expect(result.current.mutateAsync('christmas')).rejects.toMatchObject({ status: 403 });
    expect(queryClient.getQueryData(holidayThemesKeys.all)).toEqual(HOLIDAY_THEMES);
  });
});
