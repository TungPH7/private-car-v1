import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { siteSettingsKeys } from '@/features/site-settings/api/get-site-settings';
import { SITE_SETTINGS } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { act, renderWithProviders, waitFor } from '@/testing/render';

import { DocumentHoliday } from './document-holiday';

const html = document.documentElement;

describe('DocumentHoliday', () => {
  afterEach(() => {
    delete html.dataset['holiday'];
  });

  it('sets data-holiday on <html> to the holiday theme of the api', async () => {
    server.use(
      http.get('*/v1/site-settings', () =>
        HttpResponse.json({ ...SITE_SETTINGS, holidayTheme: 'christmas' }),
      ),
    );

    renderWithProviders(<DocumentHoliday />);

    await waitFor(() => expect(html.dataset['holiday']).toBe('christmas'));
  });

  it('follows the settings in the cache, as a save of the Holiday theme page writes them', async () => {
    const { queryClient } = renderWithProviders(<DocumentHoliday />);
    await waitFor(() =>
      expect(queryClient.getQueryState(siteSettingsKeys.all)?.status).toBe('success'),
    );
    expect(html.dataset['holiday']).toBe('default');

    act(() => {
      queryClient.setQueryData(siteSettingsKeys.all, {
        brandName: SITE_SETTINGS.brandName,
        holidayTheme: 'christmas',
        updatedAt: SITE_SETTINGS.updatedAt,
      });
    });

    await waitFor(() => expect(html.dataset['holiday']).toBe('christmas'));
  });

  it('keeps Default when the api fails', async () => {
    server.use(http.get('*/v1/site-settings', () => HttpResponse.json({}, { status: 503 })));
    html.dataset['holiday'] = 'default';

    const { queryClient } = renderWithProviders(<DocumentHoliday />);

    await waitFor(() =>
      expect(queryClient.getQueryState(siteSettingsKeys.all)?.status).toBe('error'),
    );
    expect(html.dataset['holiday']).toBe('default');
  });

  it('renders nothing', () => {
    const { container } = renderWithProviders(<DocumentHoliday />);
    expect(container).toBeEmptyDOMElement();
  });
});
