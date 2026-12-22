import { renderToString } from 'react-dom/server';

import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import { MessageBarForm } from '~/features/message-bar/components/message-bar-form';
import { type MessagePlace } from '~/features/message-bar/model/match-airport';
import { googleTag } from '~/lib/analytics/gtag';
import { renderWithProviders, screen, within } from '~/testing/render';

import enMessages from '../../../../messages/en.json';

// The message bar of the home page (Epic PCAR-52, Story PCAR-76; USR-HOME01.22–.29): the fields From, To, Pickup time
// and Passengers, the swap button, and the button that opens WhatsApp (AC1, AC4, AC7, AC8, AC9, AC12); and, with Story
// PCAR-77, the message written in advance in the link to WhatsApp and the generate_lead of the bar (AC2, AC3, AC5, AC6,
// AC11).

const WHATSAPP_HREF = 'https://wa.me/15555550100';
const BRAND = 'Lantern Drivers';
const PLACES_EN: MessagePlace[] = [
  { name: 'Da Nang', nameEn: 'Da Nang', isAirport: false },
  { name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
  { name: 'Da Nang Airport', nameEn: 'Da Nang Airport', isAirport: true },
  { name: 'Hue', nameEn: 'Hue', isAirport: false },
];
const PLACES_VI: MessagePlace[] = [
  { name: 'Đà Nẵng', nameEn: 'Da Nang', isAirport: false },
  { name: 'Hội An', nameEn: 'Hoi An', isAirport: false },
  { name: 'Sân bay Đà Nẵng', nameEn: 'Da Nang Airport', isAirport: true },
  { name: 'Huế', nameEn: 'Hue', isAirport: false },
];
const PLACES = PLACES_EN.map((place) => place.name);
// 2026-12-15T01:30:00Z is 08:30 in Vietnam.
const NOW = Date.UTC(2026, 11, 15, 1, 30, 0);

/** The bar as the server gives it: on /vi with the English summary line of en.json, on /en with none (AC3). */
const renderForm = (locale: 'en' | 'vi' = 'en') =>
  renderWithProviders(
    <MessageBarForm
      whatsAppHref={WHATSAPP_HREF}
      brandName={BRAND}
      places={locale === 'vi' ? PLACES_VI : PLACES_EN}
      {...(locale === 'vi' ? { summaryMessages: enMessages.MessageBar.summary } : {})}
    />,
    { locale },
  );

let open: MockInstance<typeof window.open>;
let event: MockInstance<typeof googleTag.event>;

/** The message in the link the bar opened. */
const openedMessage = () => {
  const [url] = open.mock.calls[0] ?? [];
  return new URL(String(url)).searchParams.get('text');
};

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW);
  open = vi.spyOn(window, 'open').mockReturnValue(null);
  event = vi.spyOn(googleTag, 'event');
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

  // Bug PCAR-103: Firefox keeps a field scrolled to the end of the text the guest typed, with no ellipsis.
  it.each(['From', 'To'])('AC12 shows %s from its start once the guest leaves it', async (name) => {
    const { user } = renderForm();
    const input = screen.getByRole('combobox', { name });
    await user.type(input, 'Da Nang International Airport');
    input.scrollLeft = 120;

    await user.tab();

    expect(input.scrollLeft).toBe(0);
    expect(input).toHaveValue('Da Nang International Airport');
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
    it('opens https://wa.me/<number> with the message in a new tab with noopener', async () => {
      const { user } = renderForm();
      await user.type(screen.getByLabelText('Pickup time (VN time)'), '2026-12-20T10:00');

      await user.click(
        screen.getByRole('button', { name: 'Message on WhatsApp (opens in a new tab)' }),
      );

      expect(open).toHaveBeenCalledExactlyOnceWith(
        expect.stringMatching(/^https:\/\/wa\.me\/15555550100\?text=[^&#]+$/),
        '_blank',
        'noopener,noreferrer',
      );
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

describe('<MessageBarForm /> the message written in advance', () => {
  it('AC2 opens WhatsApp on /vi with the example of the SPEC, word for word', async () => {
    const { user } = renderForm('vi');
    await user.type(screen.getByRole('combobox', { name: 'Từ' }), 'Huế');
    await user.type(screen.getByRole('combobox', { name: 'Đến' }), 'Hội An');
    await user.type(screen.getByLabelText('Thời gian đón (giờ VN)'), '2026-12-15T08:45');

    await user.click(screen.getByRole('button', { name: /Nhắn WhatsApp/ }));

    expect(openedMessage()).toBe(
      [
        'Xin chào Lantern Drivers, tôi muốn đặt xe riêng:',
        '• Từ: Huế',
        '• Đến: Hội An',
        '• Thời gian đón: 15/12/2026 08:45',
        '• Số khách: 2',
        'Private car request: Hue → Hoi An, 15 Dec 2026 08:45, 2 passengers.',
      ].join('\n'),
    );
  });

  it('AC3 writes the en version on /en, with no summary line', async () => {
    const { user } = renderForm();
    await user.type(screen.getByRole('combobox', { name: 'From' }), 'Hue');
    await user.type(screen.getByRole('combobox', { name: 'To' }), 'Hoi An');

    await user.click(screen.getByRole('button', { name: /Message on WhatsApp/ }));

    expect(openedMessage()).toBe(
      [
        "Hello Lantern Drivers, I'd like to book a private car:",
        '• From: Hue',
        '• To: Hoi An',
        '• Pickup time: ',
        '• Passengers: 2',
      ].join('\n'),
    );
  });

  it('AC5 asks for the flight number when From is an airport, after a swap too', async () => {
    const { user } = renderForm();
    await user.type(screen.getByRole('combobox', { name: 'From' }), 'Hoi An');
    await user.type(screen.getByRole('combobox', { name: 'To' }), 'da nang airport');
    await user.click(screen.getByRole('button', { name: 'Swap From and To' }));

    await user.click(screen.getByRole('button', { name: /Message on WhatsApp/ }));

    expect(openedMessage()?.split('\n').slice(1)).toEqual([
      '• From: da nang airport',
      '• To: Hoi An',
      '• Pickup time: ',
      '• Flight number: ',
      '• Passengers: 2',
    ]);
  });

  it('AC6 writes the passengers the guest typed, and only them in the summary when the rest is empty', async () => {
    const { user } = renderForm('vi');
    const count = screen.getByRole('spinbutton', { name: 'Số khách' });
    await user.clear(count);
    await user.type(count, '1');

    await user.click(screen.getByRole('button', { name: /Nhắn WhatsApp/ }));

    expect(openedMessage()?.split('\n').slice(-2)).toEqual([
      '• Số khách: 1',
      'Private car request: 1 passenger.',
    ]);
  });
});

describe('<MessageBarForm /> AC11 generate_lead', () => {
  it('AC11 sends generate_lead with whatsapp and message_bar once WhatsApp has opened', async () => {
    const { user } = renderForm('vi');
    await user.type(screen.getByRole('combobox', { name: 'Từ' }), 'Huế');

    await user.click(screen.getByRole('button', { name: /Nhắn WhatsApp/ }));

    expect(event).toHaveBeenCalledExactlyOnceWith('generate_lead', {
      lead_source: 'whatsapp',
      lead_location: 'message_bar',
    });
    // WhatsApp opens first: the event never holds it back.
    expect(open.mock.invocationCallOrder[0]).toBeLessThan(event.mock.invocationCallOrder[0] ?? 0);
  });

  it('AC11 sends nothing of what the guest typed', async () => {
    const { user } = renderForm();
    await user.type(screen.getByRole('combobox', { name: 'From' }), 'My hotel');
    await user.type(screen.getByRole('combobox', { name: 'To' }), 'Hoi An');

    await user.click(screen.getByRole('button', { name: /Message on WhatsApp/ }));

    const sent = JSON.stringify(event.mock.calls);
    expect(sent).not.toContain('My hotel');
    expect(sent).not.toContain('Hoi An');
  });

  it('AC11 sends no event when WhatsApp does not open, on a pickup time that has passed (AC7)', async () => {
    const { user } = renderForm();
    await user.type(screen.getByLabelText('Pickup time (VN time)'), '2026-12-15T08:00');

    await user.click(screen.getByRole('button', { name: /Message on WhatsApp/ }));

    expect(open).not.toHaveBeenCalled();
    expect(event).not.toHaveBeenCalled();
  });

  it('AC11 sends no event when Enter in From only moves on to To', async () => {
    const { user } = renderForm();
    await user.type(screen.getByRole('combobox', { name: 'From' }), 'Hue{Enter}');

    expect(event).not.toHaveBeenCalled();
  });
});

describe('<MessageBarForm /> in the HTML of the server', () => {
  const html = renderToString(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <MessageBarForm whatsAppHref={WHATSAPP_HREF} brandName={BRAND} places={PLACES_EN} />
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
