import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { formatClockTime } from '@/lib/i18n/format-time';
import { HOLIDAY_THEMES, holidayThemeSelection } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { renderWithProviders, screen, waitFor, within } from '@/testing/render';

import { HolidayThemePicker } from './holiday-theme-picker';

// ADM-SET01.13–.17 and the save status line of ADM-SET01.10, in English (the test i18n). The colours and sizes are the
// E2E's: jsdom does not paint.

const SAVED_AT = '2026-12-08T03:42:00Z';

function card(name: RegExp) {
  return screen.getByRole('radio', { name }).closest('label') as HTMLElement;
}

async function renderPicker() {
  const result = renderWithProviders(<HolidayThemePicker />);
  await screen.findByRole('radio', { name: /Christmas/ });
  return result;
}

function answerSave(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put('*/v1/site-settings/holiday-theme', resolver));
}

afterEach(() => {
  resetApiAuth();
});

describe('HolidayThemePicker', () => {
  it('AC21 shows Default of the Year round group and Christmas of the Holiday group, each with its description', async () => {
    await renderPicker();

    expect(screen.getByRole('heading', { level: 2, name: 'Choose a theme' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Holiday theme' })).toBeInTheDocument();
    const defaultCard = within(card(/Default/));
    expect(defaultCard.getByText('Year round')).toBeInTheDocument();
    expect(defaultCard.getByText(/orange of a lantern/)).toBeInTheDocument();
    const christmasCard = within(card(/Christmas/));
    expect(christmasCard.getByText('Holiday')).toBeInTheDocument();
    expect(christmasCard.getByText(/snow falling on the hero photo/)).toBeInTheDocument();
  });

  it('AC21 marks the theme in use with its ring and the "In use" label', async () => {
    await renderPicker();

    expect(within(card(/Default/)).getByText('In use')).toBeInTheDocument();
    expect(card(/Default/)).toHaveClass('ptile--current');
    expect(within(card(/Christmas/)).queryByText('In use')).not.toBeInTheDocument();
    expect(card(/Christmas/)).not.toHaveClass('ptile--current');
  });

  it('starts on the theme in use, with nothing to apply', async () => {
    await renderPicker();

    expect(screen.getByRole('radio', { name: /Default/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Apply' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('does not save when Apply is pressed with the theme in use', async () => {
    const save = vi.fn(() => HttpResponse.json(holidayThemeSelection('default')));
    answerSave(save);
    const { user } = await renderPicker();

    await user.click(screen.getByRole('button', { name: 'Apply' }));

    expect(save).not.toHaveBeenCalled();
  });

  it('moves the choice to another theme, while the ring and "In use" stay until it is saved', async () => {
    const { user } = await renderPicker();

    await user.click(screen.getByRole('radio', { name: /Christmas/ }));

    expect(screen.getByRole('radio', { name: /Christmas/ })).toBeChecked();
    expect(within(card(/Default/)).getByText('In use')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('AC22 saves the chosen theme, moves "In use" to it and reports the time of the save', async () => {
    let body: unknown;
    answerSave(async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(holidayThemeSelection('christmas', SAVED_AT));
    });
    const { user, store } = await renderPicker();

    await user.click(screen.getByRole('radio', { name: /Christmas/ }));
    await user.click(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(within(card(/Christmas/)).getByText('In use')).toBeInTheDocument());
    expect(body).toEqual({ code: 'christmas' });
    expect(card(/Christmas/)).toHaveClass('ptile--current');
    expect(store.getState().ui.savedAt).toBe(SAVED_AT);
    expect(screen.getByRole('status')).toHaveTextContent(
      `Saved at ${formatClockTime(SAVED_AT, 'en')} · the web updates in a few seconds`,
    );
    expect(screen.getByRole('button', { name: 'Apply' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('says it is saving, and takes no second press, while the api has not answered', async () => {
    const save = vi.fn(async () => {
      await delay(50);
      return HttpResponse.json(holidayThemeSelection('christmas'));
    });
    answerSave(save);
    const { user } = await renderPicker();
    await user.click(screen.getByRole('radio', { name: /Christmas/ }));

    await user.click(screen.getByRole('button', { name: 'Apply' }));
    const saving = screen.getByRole('button', { name: 'Saving…' });
    expect(saving).toHaveAttribute('aria-disabled', 'true');
    await user.click(saving);

    await screen.findByRole('button', { name: 'Apply' });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('AC26 says the account may not change the theme when the api answers 403, and keeps the theme in use', async () => {
    answerSave(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    const { user, store } = await renderPicker();

    await user.click(screen.getByRole('radio', { name: /Christmas/ }));
    await user.click(screen.getByRole('button', { name: 'Apply' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This account may not change the theme.',
    );
    expect(within(card(/Default/)).getByText('In use')).toBeInTheDocument();
    expect(store.getState().ui.savedAt).toBeNull();
  });

  it('AC26 sends the admin to sign in again when the api answers 401, and keeps the theme in use', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerSave(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    const { user } = await renderPicker();

    await user.click(screen.getByRole('radio', { name: /Christmas/ }));
    await user.click(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
    expect(within(card(/Default/)).getByText('In use')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks to check the network and press Apply again when the save does not reach the api', async () => {
    answerSave(() => HttpResponse.error());
    const { user } = await renderPicker();

    await user.click(screen.getByRole('radio', { name: /Christmas/ }));
    await user.click(screen.getByRole('button', { name: 'Apply' }));

    // The api client tries a PUT that got no answer twice more, with a backoff of up to 0.9 s in all.
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toHaveTextContent(
      'The theme was not saved. Check the network, then press Apply again.',
    );
    expect(within(card(/Default/)).getByText('In use')).toBeInTheDocument();
  });

  it('leaves out a theme the admin has no tokens for', async () => {
    server.use(
      http.get('*/v1/holiday-themes', () =>
        HttpResponse.json([
          ...HOLIDAY_THEMES,
          { code: 'lunar-new-year', group: 'HOLIDAY', position: 3, active: false },
        ]),
      ),
    );

    await renderPicker();

    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });

  it('says the themes did not load, and loads them again on "Try again"', async () => {
    server.use(
      http.get('*/v1/holiday-themes', () => HttpResponse.json({}, { status: 404 }), {
        once: true,
      }),
    );
    const { user } = renderWithProviders(<HolidayThemePicker />);

    expect(await screen.findByRole('alert')).toHaveTextContent('The themes did not load.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('radio', { name: /Christmas/ })).toBeInTheDocument();
  });

  it('forgets the save when the admin leaves the page, so no other page reports it', async () => {
    const { user, store, unmount } = await renderPicker();
    await user.click(screen.getByRole('radio', { name: /Christmas/ }));
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(store.getState().ui.savedAt).not.toBeNull());

    unmount();

    expect(store.getState().ui.savedAt).toBeNull();
  });
});
