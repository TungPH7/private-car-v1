import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { type Locale, locales } from '~/config/i18n';
import { useErrorMessages } from '~/i18n/use-error-messages';

import enMessages from '../../messages/en.json';
import frMessages from '../../messages/fr.json';
import jaMessages from '../../messages/ja.json';
import koMessages from '../../messages/ko.json';
import viMessages from '../../messages/vi.json';
import zhMessages from '../../messages/zh.json';

const errorStrings: Record<Locale, typeof enMessages.Error> = {
  en: enMessages.Error,
  vi: viMessages.Error,
  ko: koMessages.Error,
  zh: zhMessages.Error,
  ja: jaMessages.Error,
  fr: frMessages.Error,
};

// The strings of the page of a render error for app/global-error.tsx, which renders outside the provider of next-intl
// when the layout itself fails: they load with the error, in the language of the URL, so that no page carries the
// messages of six languages in its bundle.
describe('useErrorMessages', () => {
  it('has nothing until the messages of the language have loaded', () => {
    const { result } = renderHook(() => useErrorMessages('en'));

    expect(result.current).toBeNull();
  });

  it('loads the strings of the page of a render error in the language asked for', async () => {
    const { result } = renderHook(() => useErrorMessages('vi'));

    await waitFor(() => {
      expect(result.current).toEqual({
        title: 'Đã có lỗi',
        heading: 'Đã có lỗi',
        description: 'Vui lòng thử lại sau giây lát.',
        retry: 'Thử lại',
      });
    });
  });

  it.each(locales)('loads the Error strings of messages/%s.json', async (locale) => {
    const { result } = renderHook(() => useErrorMessages(locale));

    await waitFor(() => {
      expect(result.current).toEqual(errorStrings[locale]);
    });
  });

  it('loads the strings again when the language changes', async () => {
    const { result, rerender } = renderHook(
      ({ locale }: { locale: Locale }) => useErrorMessages(locale),
      { initialProps: { locale: 'en' } },
    );
    await waitFor(() => {
      expect(result.current?.retry).toBe('Try again');
    });

    rerender({ locale: 'fr' });

    await waitFor(() => {
      expect(result.current?.retry).toBe('Réessayer');
    });
  });
});
