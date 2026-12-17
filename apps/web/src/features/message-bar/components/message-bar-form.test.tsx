import { renderToString } from 'react-dom/server';

import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import { MessageBarForm } from '~/features/message-bar/components/message-bar-form';
import { renderWithProviders, screen, within } from '~/testing/render';

import enMessages from '../../../../messages/en.json';

// The message bar of the home page (Epic PCAR-52, Story PCAR-76; USR-HOME01.22–.29): the fields From, To, Pickup time
// and Passengers, the swap button, and the button that opens WhatsApp (AC1, AC4, AC7, AC8, AC9, AC12). In this Story
// the button opens https://wa.me/<number>; the message and the event come with Story PCAR-77.

const WHATSAPP_HREF = 'https://wa.me/15555550100';
const PLACES = ['Da Nang', 'Hoi An', 'Da Nang Airport', 'Hue'];
// 2026-12-15T01:30:00Z is 08:30 in Vietnam.
const NOW = Date.UTC(2026, 11, 15, 1, 30, 0);

const renderForm = (locale: 'en' | 'vi' = 'en') =>
  renderWithProviders(<MessageBarForm whatsAppHref={WHATSAPP_HREF} places={PLACES} />, { locale });

let open: MockInstance<typeof window.open>;

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW);
  open = vi.spyOn(window, 'open').mockReturnValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('<MessageBarForm />', () => {
  it('AC1 is a form named "Book a private car on WhatsApp", not a search', () => {
    renderForm();

    expect(
      screen.getByRole('form', { name: 'Book a private car on WhatsApp' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('search')).toBeNull();
  });

  it('AC12 gives every field a label that assistive technology reads', () => {
    renderForm();

    expect(screen.getByRole('combobox', { name: 'From' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'To' })).toBeInTheDocument();
    expect(screen.getByLabelText('Pickup time (VN time)')).toHaveAttribute(
      'type',
      'datetime-local',
    );
    expect(screen.getByRole('spinbutton', { name: 'Passengers' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Passengers' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Swap From and To' })).toHaveAttribute(
      'type',
      'button',
    );
  });

  it('gives every field a name, as the browser expects of a form field', () => {
    const { container } = renderForm();

    expect(Array.from(container.querySelectorAll('input')).map((input) => input.name)).toEqual([
      'from',
      'to',
      'pickup-time',
      'passengers',
    ]);
  });

  it('AC1 shows the placeholder of the places and the button in the language of the page', () => {
    renderForm('vi');

    expect(screen.getByRole('form', { name: 'Đặt xe riêng qua WhatsApp' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Từ' })).toHaveAttribute(
      'placeholder',
      'Thành phố, sân bay hoặc khách sạn',
    );
    expect(screen.getByRole('combobox', { name: 'Đến' })).toBeInTheDocument();
    expect(screen.getByLabelText('Thời gian đón (giờ VN)')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Nhắn WhatsApp (mở trong tab mới)' }),
    ).toBeInTheDocument();
  });

  it('AC4 suggests the places of the routes in both From and To, and still takes any text', async () => {
    const { user } = renderForm();
    const from = screen.getByRole('combobox', { name: 'From' });
    const to = screen.getByRole('combobox', { name: 'To' });

    const listId = from.getAttribute('list');
    expect(listId).toBeTruthy();
    expect(to).toHaveAttribute('list', listId);
    const datalist = document.getElementById(listId ?? '');
    expect(datalist?.tagName).toBe('DATALIST');
    expect(
      Array.from(datalist?.querySelectorAll('option') ?? []).map((option) => option.value),
    ).toEqual(PLACES);

    await user.type(from, 'My hotel, An Bang beach');
    expect(from).toHaveValue('My hotel, An Bang beach');
  });

  it('AC4 keeps From and To to 100 characters, with no autofill of the browser', () => {
    renderForm();

    for (const name of ['From', 'To']) {
      const field = screen.getByRole('combobox', { name });
      expect(field).toHaveAttribute('maxlength', '100');
      expect(field).toHaveAttribute('autocomplete', 'off');
      expect(field).toHaveAttribute('enterkeyhint', 'next');
    }
  });

  it('AC9 swaps From and To, and keeps the focus on the swap button', async () => {
    const { user } = renderForm('vi');
    await user.type(screen.getByRole('combobox', { name: 'Từ' }), 'Huế');
    await user.type(screen.getByRole('combobox', { name: 'Đến' }), 'Hội An');

    const swap = screen.getByRole('button', { name: 'Đổi chỗ Từ và Đến' });
    await user.click(swap);

    expect(screen.getByRole('combobox', { name: 'Từ' })).toHaveValue('Hội An');
    expect(screen.getByRole('combobox', { name: 'Đến' })).toHaveValue('Huế');
    expect(swap).toHaveFocus();
  });

  describe('AC8 passengers', () => {
    it('starts at 2', () => {
      renderForm();

      expect(screen.getByRole('spinbutton', { name: 'Passengers' })).toHaveValue(2);
    });

    it('goes down to 1, where "−" is off but keeps the focus', async () => {
      const { user } = renderForm();
      const fewer = screen.getByRole('button', { name: 'Fewer passengers' });

      await user.click(fewer);
      expect(screen.getByRole('spinbutton', { name: 'Passengers' })).toHaveValue(1);
      expect(fewer).toHaveAttribute('aria-disabled', 'true');
      expect(fewer).not.toBeDisabled();

      await user.click(fewer);
      expect(screen.getByRole('spinbutton', { name: 'Passengers' })).toHaveValue(1);
      expect(fewer).toHaveFocus();
    });

    it('goes up to 20, where "+" is off', async () => {
      const { user } = renderForm();
      const more = screen.getByRole('button', { name: 'More passengers' });
      expect(more).toHaveAttribute('aria-disabled', 'false');

      // Typed up to 19, then one press to 20 and one more that changes nothing: 18 presses from 2 take longer than the
      // timeout of a test on a busy machine.
      const input = screen.getByRole('spinbutton', { name: 'Passengers' });
      await user.clear(input);
      await user.type(input, '19');
      await user.click(more);
      expect(input).toHaveValue(20);
      await user.click(more);

      expect(input).toHaveValue(20);
      expect(more).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('button', { name: 'Fewer passengers' })).toHaveAttribute(
        'aria-disabled',
        'false',
      );
    });

    it('points both buttons at the number they change', () => {
      renderForm();
      const input = screen.getByRole('spinbutton', { name: 'Passengers' });

      for (const name of ['Fewer passengers', 'More passengers']) {
        expect(screen.getByRole('button', { name })).toHaveAttribute('aria-controls', input.id);
      }
      expect(input).toHaveAttribute('min', '1');
      expect(input).toHaveAttribute('max', '20');
    });

    it('brings a number typed out of the range back to 20 or 1 when the guest leaves the field', async () => {
      const { user } = renderForm();
      const input = screen.getByRole('spinbutton', { name: 'Passengers' });

      await user.clear(input);
      await user.type(input, '35');
      await user.tab();
      expect(input).toHaveValue(20);

      await user.clear(input);
      await user.type(input, '0');
      await user.tab();
      expect(input).toHaveValue(1);
    });
  });

  describe('AC7 pickup time in Vietnam time', () => {
    it('sets the min of the picker to now in Vietnam once the guest comes to the field', async () => {
      const { user } = renderForm();
      const pickup = screen.getByLabelText('Pickup time (VN time)');

      await user.click(pickup);

      expect(pickup).toHaveAttribute('min', '2026-12-15T08:30');
    });

    it('shows the error in the language of the page, moves the focus to the field and opens nothing', async () => {
      const { user } = renderForm('vi');
      const pickup = screen.getByLabelText('Thời gian đón (giờ VN)');
      await user.type(pickup, '2026-12-15T08:00');

      await user.click(screen.getByRole('button', { name: /Nhắn WhatsApp/ }));

      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(
        'Thời gian đón đã qua. Hãy chọn thời gian muộn hơn (giờ Việt Nam).',
      );
      expect(pickup).toHaveFocus();
      expect(pickup).toHaveAttribute('aria-invalid', 'true');
      expect(pickup).toHaveAttribute('aria-describedby', alert.id);
      expect(open).not.toHaveBeenCalled();
    });

    it('checks the time the field holds when the form is sent, even one set with no input event', async () => {
      const { user } = renderForm();
      const pickup = screen.getByLabelText<HTMLInputElement>('Pickup time (VN time)');
      // As an autofill or a tool may do: the value of the element changes, and React hears nothing.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        pickup,
        '2026-12-15T08:00',
      );

      await user.click(screen.getByRole('button', { name: /Message on WhatsApp/ }));

      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(open).not.toHaveBeenCalled();
    });

    it('hides the error once the time is valid again', async () => {
      const { user } = renderForm();
      const pickup = screen.getByLabelText('Pickup time (VN time)');
      await user.type(pickup, '2026-12-14T09:00');
      await user.click(screen.getByRole('button', { name: /Message on WhatsApp/ }));
      expect(screen.getByRole('alert')).toBeInTheDocument();

      await user.clear(pickup);
      await user.type(pickup, '2026-12-16T09:00');

      expect(screen.queryByRole('alert')).toBeNull();
      expect(pickup).not.toHaveAttribute('aria-invalid');
      expect(pickup).not.toHaveAttribute('aria-describedby');
    });

    it('lets the browser check nothing itself, so its own bubble never shows in another language', () => {
      renderForm();

      expect(screen.getByRole('form')).toHaveAttribute('novalidate');
    });
  });

  describe('AC12 the button opens WhatsApp', () => {
    it('opens https://wa.me/<number> in a new tab with noopener', async () => {
      const { user } = renderForm();
      await user.type(screen.getByLabelText('Pickup time (VN time)'), '2026-12-20T10:00');

      await user.click(
        screen.getByRole('button', { name: 'Message on WhatsApp (opens in a new tab)' }),
      );

      expect(open).toHaveBeenCalledExactlyOnceWith(WHATSAPP_HREF, '_blank', 'noopener,noreferrer');
    });

    it('opens WhatsApp with every field empty (AC6)', async () => {
      const { user } = renderForm();

      await user.click(screen.getByRole('button', { name: /Message on WhatsApp/ }));

      expect(open).toHaveBeenCalledOnce();
    });

    it('draws the chat bubble before the text, hidden from assistive technology', () => {
      renderForm();
      const button = screen.getByRole('button', { name: /Message on WhatsApp/ });

      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      expect(within(button).getByText('(opens in a new tab)')).toBeInTheDocument();
    });

    it('moves on to To when the guest presses Enter in From, and opens nothing', async () => {
      const { user } = renderForm();
      await user.type(screen.getByRole('combobox', { name: 'From' }), 'Hue{Enter}');

      expect(screen.getByRole('combobox', { name: 'To' })).toHaveFocus();
      expect(open).not.toHaveBeenCalled();
    });

    it('moves on to the pickup time when the guest presses Enter in To', async () => {
      const { user } = renderForm();
      await user.type(screen.getByRole('combobox', { name: 'To' }), 'Hoi An{Enter}');

      expect(screen.getByLabelText('Pickup time (VN time)')).toHaveFocus();
      expect(open).not.toHaveBeenCalled();
    });

    it('opens WhatsApp when the guest presses Enter in Passengers, as the button does', async () => {
      const { user } = renderForm();
      await user.type(screen.getByRole('spinbutton', { name: 'Passengers' }), '{Enter}');

      expect(open).toHaveBeenCalledOnce();
    });
  });
});

describe('<MessageBarForm /> in the HTML of the server', () => {
  const html = renderToString(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <MessageBarForm whatsAppHref={WHATSAPP_HREF} places={PLACES} />
    </NextIntlClientProvider>,
  );
  const container = document.createElement('div');
  container.innerHTML = html;

  it('AC12 makes the button a link to WhatsApp, which works before the JavaScript loads', () => {
    const link = container.querySelector('a');

    expect(link).toHaveAttribute('href', WHATSAPP_HREF);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent('Message on WhatsApp (opens in a new tab)');
    expect(container.querySelector('button[type="submit"]')).toBeNull();
  });

  it('AC1 has every field and the suggestions in the HTML, with no min on the pickup time yet', () => {
    expect(container.querySelectorAll('input')).toHaveLength(4);
    expect(container.querySelectorAll('datalist option')).toHaveLength(PLACES.length);
    expect(container.querySelector('input[type="datetime-local"]')).not.toHaveAttribute('min');
    expect(container.querySelector('input[type="number"]')).toHaveAttribute('value', '2');
  });
});
