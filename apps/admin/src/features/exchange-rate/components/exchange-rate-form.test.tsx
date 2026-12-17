import { http, HttpResponse, type JsonBodyType } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { formatClockTime } from '@/lib/i18n/format-time';
import { EXCHANGE_RATE, savedExchangeRate } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { renderWithProviders, screen, waitFor } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { ExchangeRateForm } from './exchange-rate-form';

// ADM-SET02.4–.9 and the save status line of ADM-SET02.2, in English (the test i18n) unless a test says otherwise. The
// colours and sizes are the E2E's: jsdom does not paint.

const SAVED_AT = '2026-12-17T03:42:00Z';
const NO_RATE_PREVIEW = 'No exchange rate: the web shows VND prices only.';
const INVALID = 'Enter a whole number from 10,000 to 100,000.';

function field() {
  return screen.getByRole('textbox', { name: '1 USD = dong' });
}

function saveButton() {
  return screen.getByRole('button', { name: /^(Save|Saving…)$/ });
}

/** The visible preview under the field. */
function preview() {
  return screen.getByTestId('usd-preview');
}

async function renderForm() {
  const result = renderWithProviders(<ExchangeRateForm />);
  await waitFor(() => {
    expect(field()).toBeInTheDocument();
  });
  return result;
}

function answerRate(body: JsonBodyType, status = 200) {
  server.use(http.get('*/v1/admin/exchange-rate', () => HttpResponse.json(body, { status })));
}

function answerSave(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put('*/v1/admin/exchange-rate', resolver));
}

afterEach(() => {
  resetApiAuth();
});

describe('ExchangeRateForm', () => {
  it('shows the card "USD exchange rate" with the rate in use, its preview and the note', async () => {
    await renderForm();

    expect(screen.getByRole('region', { name: 'USD exchange rate' })).toBeInTheDocument();
    expect(field()).toHaveValue('26,000');
    expect(field()).toHaveAttribute('inputmode', 'numeric');
    expect(preview()).toHaveTextContent('Example: ₫1,200,000 ≈ ~$46');
    expect(
      screen.getByText(
        'Dong for 1 USD, a whole number from 10,000 to 100,000. Leave it empty and the web shows VND prices only.',
      ),
    ).toBeInTheDocument();
    expect(field()).toHaveAccessibleDescription(
      'Dong for 1 USD, a whole number from 10,000 to 100,000. Leave it empty and the web shows VND prices only.',
    );
  });

  it('writes the rate and its preview the Vietnamese way in Vietnamese', async () => {
    await testI18n.changeLanguage('vi');
    renderWithProviders(<ExchangeRateForm />);

    const input = await screen.findByRole('textbox', { name: '1 USD = đồng' });
    await waitFor(() => {
      expect(input).toHaveValue('26.000');
    });
    expect(preview().textContent).toMatch(/^Ví dụ: 1\.200\.000\s₫ ≈ ~\$46$/);
  });

  it('starts with nothing to save', async () => {
    await renderForm();

    expect(saveButton()).toHaveTextContent('Save');
    expect(saveButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('shows an empty field and no dollar preview when no rate is set', async () => {
    answerRate({ ...EXCHANGE_RATE, vndPerUsd: null });
    await renderForm();

    await waitFor(() => {
      expect(preview()).toHaveTextContent(NO_RATE_PREVIEW);
    });
    expect(field()).toHaveValue('');
  });

  it('previews the dollar price of the rate being typed', async () => {
    const { user } = await renderForm();

    await user.clear(field());
    await user.type(field(), '25000');

    expect(preview()).toHaveTextContent('Example: ₫1,200,000 ≈ ~$48');
  });

  it('reads the preview aloud only once the field loses focus, not at each key', async () => {
    const { user } = await renderForm();
    const spoken = screen.getByTestId('usd-preview-live');
    expect(preview()).toHaveAttribute('aria-hidden', 'true');
    expect(spoken).toHaveAttribute('aria-live', 'polite');

    await user.clear(field());
    await user.type(field(), '25000');
    expect(spoken).toHaveTextContent('Example: ₫1,200,000 ≈ ~$46');

    await user.tab();
    expect(spoken).toHaveTextContent('Example: ₫1,200,000 ≈ ~$48');
  });

  it('writes the digit groups of the rate when the field loses focus', async () => {
    const { user } = await renderForm();

    await user.clear(field());
    await user.type(field(), '25000');
    await user.tab();

    expect(field()).toHaveValue('25,000');
  });

  it('has nothing to save when the rate typed is the one in use, written another way', async () => {
    const { user } = await renderForm();

    await user.clear(field());
    await user.type(field(), '26000');

    expect(saveButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('AC45 refuses a rate out of 10,000 to 100,000 at the field, and keeps the rate in use', async () => {
    const save = vi.fn(() => HttpResponse.json(savedExchangeRate(9999, 3)));
    answerSave(save);
    const { user } = await renderForm();

    await user.clear(field());
    await user.type(field(), '9999');
    await user.tab();

    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(INVALID);
    expect(field()).toHaveAccessibleDescription(expect.stringContaining(INVALID));
    expect(preview()).toHaveTextContent(NO_RATE_PREVIEW);

    await user.click(saveButton());
    expect(save).not.toHaveBeenCalled();
    expect(field()).toHaveFocus();
  });

  it('AC45 refuses a rate that is not a whole number when Save is pressed', async () => {
    const save = vi.fn(() => HttpResponse.json(savedExchangeRate(26000, 3)));
    answerSave(save);
    const { user } = await renderForm();

    await user.clear(field());
    await user.type(field(), '26000.5');
    await user.click(saveButton());

    expect(screen.getByRole('alert')).toHaveTextContent(INVALID);
    expect(save).not.toHaveBeenCalled();
    expect(field()).toHaveFocus();
  });

  it('waits for Save to show the error when the focus leaves the field for Save, so the error does not move Save away from the click', async () => {
    const { user } = await renderForm();
    await user.clear(field());
    await user.type(field(), '9999');

    // The press of the pointer moves the focus to Save; the click comes when it is released.
    await user.pointer({ keys: '[MouseLeft>]', target: saveButton() });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.pointer({ keys: '[/MouseLeft]', target: saveButton() });
    expect(screen.getByRole('alert')).toHaveTextContent(INVALID);
    expect(field()).toHaveFocus();
  });

  it('takes the error away once the rate typed is valid', async () => {
    const { user } = await renderForm();
    await user.clear(field());
    await user.type(field(), '9999');
    await user.tab();

    await user.type(field(), '0');

    expect(field()).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC45 saves 25,000 with the version it read, then reports the time of the save', async () => {
    let body: unknown;
    answerSave(async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(savedExchangeRate(25000, 3, SAVED_AT));
    });
    const { user, store } = await renderForm();

    await user.clear(field());
    await user.type(field(), '25.000');
    await user.click(saveButton());

    await waitFor(() => {
      expect(store.getState().ui.savedAt).toBe(SAVED_AT);
    });
    expect(body).toEqual({ vndPerUsd: 25000, version: 3 });
    expect(screen.getByRole('status')).toHaveTextContent(
      `Saved at ${formatClockTime(SAVED_AT, 'en')} · the web updates in a few seconds`,
    );
    expect(field()).toHaveValue('25,000');
    expect(saveButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('AC45 clears the rate with null when the field is empty, so the web shows VND only', async () => {
    let body: unknown;
    answerSave(async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(savedExchangeRate(null, 3, SAVED_AT));
    });
    const { user, store } = await renderForm();

    await user.clear(field());
    await user.click(saveButton());

    await waitFor(() => {
      expect(store.getState().ui.savedAt).toBe(SAVED_AT);
    });
    expect(body).toEqual({ vndPerUsd: null, version: 3 });
    expect(field()).toHaveValue('');
    expect(preview()).toHaveTextContent(NO_RATE_PREVIEW);
  });

  it('says "Saving…" and saves once while it saves', async () => {
    const save = vi.fn();
    // The api answers only once the test lets it, so the save is still running while the test looks at the button.
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    answerSave(async () => {
      save();
      await released;
      return HttpResponse.json(savedExchangeRate(25000, 3));
    });
    const { user } = await renderForm();
    await user.clear(field());
    await user.type(field(), '25000');

    await user.click(saveButton());
    await waitFor(() => {
      expect(saveButton()).toHaveTextContent('Saving…');
    });
    await user.click(saveButton());

    expect(saveButton()).toHaveAttribute('aria-disabled', 'true');
    release();
    await waitFor(() => {
      expect(saveButton()).toHaveTextContent('Save');
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it.each([
    [403, { code: 'ACCESS_DENIED' }, 'This account may not change the exchange rate.'],
    [
      409,
      { code: 'OPTIMISTIC_LOCK_CONFLICT' },
      'The exchange rate was changed elsewhere. Reload the page, then enter it again.',
    ],
    [
      500,
      { code: 'INTERNAL_ERROR' },
      'The exchange rate was not saved. Check the network, then press Save again.',
    ],
  ] as const)(
    'AC44 tells a save refused with %i, and keeps the rate in use',
    async (status, body, message) => {
      answerSave(() => HttpResponse.json(body, { status }));
      const { user, store } = await renderForm();

      await user.clear(field());
      await user.type(field(), '25000');
      await user.click(saveButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(store.getState().ui.savedAt).toBeNull();
      expect(field()).toHaveValue('25,000');
      expect(field()).not.toHaveAttribute('aria-invalid');
    },
  );

  it('shows a refusal of the rate by the api as the error of the field', async () => {
    answerSave(() =>
      HttpResponse.json(
        { code: 'VALIDATION_FAILED', errors: [{ field: 'vndPerUsd', message: 'x' }] },
        { status: 400 },
      ),
    );
    const { user } = await renderForm();

    await user.clear(field());
    await user.type(field(), '25000');
    await user.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(INVALID);
    expect(field()).toHaveAttribute('aria-invalid', 'true');
  });

  it('takes the message of a failed save away once the rate is typed again', async () => {
    answerSave(() => HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }));
    const { user } = await renderForm();
    await user.clear(field());
    await user.type(field(), '25000');
    await user.click(saveButton());
    await screen.findByRole('alert');

    await user.type(field(), '1');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('signs in again when the session has ended, with no message', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerSave(() => HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 }));
    const { user } = await renderForm();

    await user.clear(field());
    await user.type(field(), '25000');
    await user.click(saveButton());

    await waitFor(() => {
      expect(onUnauthorized).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says so when the rate does not load, and loads it again on Try again', async () => {
    answerRate({ code: 'INTERNAL_ERROR' }, 500);
    const { user } = renderWithProviders(<ExchangeRateForm />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The exchange rate did not load. Check the network, then try again.',
    );
    answerRate(EXCHANGE_RATE);
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(field()).toHaveValue('26,000');
    });
  });

  it('says it loads before the rate is there', () => {
    renderWithProviders(<ExchangeRateForm />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('clears the save status line when the page is left', async () => {
    answerSave(() => HttpResponse.json(savedExchangeRate(25000, 3, SAVED_AT)));
    const { user, store, unmount } = await renderForm();
    await user.clear(field());
    await user.type(field(), '25000');
    await user.click(saveButton());
    await waitFor(() => {
      expect(store.getState().ui.savedAt).toBe(SAVED_AT);
    });

    unmount();

    expect(store.getState().ui.savedAt).toBeNull();
  });
});
