import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { TripBookingForm } from '~/features/trip-booking/components/trip-booking-form';
import { type TripOption } from '~/features/trip-booking/model/build-trip-message';
import { googleTag } from '~/lib/analytics/gtag';
import { act, renderWithProviders, screen, within } from '~/testing/render';

import enMessages from '../../../../messages/en.json';

// The WhatsApp form of the page of a tour (Epic PCAR-104, Story PCAR-117; USR-TRIP02.15–.20): the fields Date,
// Passengers and Car, and the button that opens WhatsApp with the message written in advance (AC6), checks the date
// against today in Vietnam and sends generate_lead (AC7), each field with a label (AC13). With packages, the form of
// the hourly car hire (USR-TRIP03.14–.20), whose field Package decides the cars (AC12).

const WHATSAPP_HREF = 'https://wa.me/15555550100';
/** 08:30 on 15/12/2026 in Vietnam. */
const NOW = Date.UTC(2026, 11, 15, 1, 30, 0);

const TOUR: TripOption = {
  subject: { kind: 'tour', name: 'Hue City Tour – 3 Sites', nameEn: 'Hue City Tour – 3 Sites' },
  vehicleTypes: ['seat-4', 'seat-7'],
};
const TOUR_VI: TripOption = {
  subject: { kind: 'tour', name: 'Huế City Tour – 3 Điểm', nameEn: 'Hue City Tour – 3 Sites' },
  vehicleTypes: ['seat-4', 'seat-7'],
};
/** The packages of AC12: 4 hours with both cars, 8 hours with the 4-seat car only. */
const PACKAGES: TripOption[] = [
  { subject: { kind: 'package', hours: 4, km: 50 }, vehicleTypes: ['seat-4', 'seat-7'] },
  { subject: { kind: 'package', hours: 8, km: 100 }, vehicleTypes: ['seat-4'] },
];

const formOf = (locale: Locale, title: string, options: readonly TripOption[]) => (
  <TripBookingForm
    whatsAppHref={WHATSAPP_HREF}
    brandName="Lantern Drivers"
    title={title}
    options={options}
    location="day_trip_form"
    {...(locale === 'en' ? {} : { summaryMessages: enMessages.TripBooking.summary })}
  />
);

/** The form as the server gives it: on /vi with the English summary line of en.json, on /en with none. */
const renderTour = (locale: 'en' | 'vi' = 'en', option = locale === 'vi' ? TOUR_VI : TOUR) =>
  renderWithProviders(
    formOf(locale, locale === 'vi' ? 'Đặt tour này' : 'Book this day trip', [option]),
    { locale },
  );

const renderPackages = () => renderWithProviders(formOf('en', 'Book a package', PACKAGES));

const dateField = () => screen.getByLabelText<HTMLInputElement>('Date (optional)');
const submitButton = () => screen.getByRole('button', { name: /Message on WhatsApp/ });
const cars = () => screen.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent);

let open: MockInstance<typeof window.open>;
let event: MockInstance<typeof googleTag.event>;

/** The message in the link the form opened. */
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

describe('<TripBookingForm /> of a tour', () => {
  it('AC13 is a form named by its H3, not a search, and every field has a label', () => {
    renderTour();

    const form = screen.getByRole('form', { name: 'Book this day trip' });
    expect(
      within(form).getByRole('heading', { level: 3, name: 'Book this day trip' }),
    ).toBeInTheDocument();
    expect(dateField()).toHaveAttribute('type', 'date');
    expect(within(form).getByRole('group', { name: 'Passengers' })).toBeInTheDocument();
    expect(within(form).getByRole('spinbutton', { name: 'Passengers' })).toBeInTheDocument();
    expect(within(form).getByRole('group', { name: 'Car' })).toBeInTheDocument();
    expect(cars()).toEqual(['4 seats', '7 seats']);
    expect(
      within(form).getByRole('button', { name: 'Message on WhatsApp (opens in a new tab)' }),
    ).toHaveAttribute('type', 'submit');
    expect(within(form).queryByLabelText('Package')).toBeNull();
  });

  it('AC13 writes every field in the language of the page', () => {
    renderTour('vi');

    expect(screen.getByRole('form', { name: 'Đặt tour này' })).toBeInTheDocument();
    expect(screen.getByLabelText('Ngày (không bắt buộc)')).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Số khách' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bớt một khách' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm một khách' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Loại xe' })).toBeInTheDocument();
    expect(cars()).toEqual(['Xe 4 chỗ', 'Xe 7 chỗ']);
    expect(
      screen.getByRole('button', { name: 'Nhắn WhatsApp (mở trong tab mới)' }),
    ).toBeInTheDocument();
  });

  it('AC6 opens WhatsApp on /vi with the example of the SPEC, word for word, in a new tab with noopener', async () => {
    const { user } = renderTour('vi');
    await user.type(screen.getByLabelText('Ngày (không bắt buộc)'), '2026-12-15');

    await user.click(screen.getByRole('button', { name: /Nhắn WhatsApp/ }));

    expect(open).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^https:\/\/wa\.me\/15555550100\?text=[^&#]+$/),
      '_blank',
      'noopener,noreferrer',
    );
    expect(openedMessage()).toBe(
      [
        'Xin chào Lantern Drivers, tôi muốn đặt tour trong ngày:',
        '• Tour: Huế City Tour – 3 Điểm',
        '• Ngày: 15/12/2026',
        '• Số khách: 2',
        '• Loại xe: Xe 4 chỗ',
        'Day trip request: Hue City Tour – 3 Sites, 15 Dec 2026, 2 passengers, 4-seat car.',
      ].join('\n'),
    );
  });

  it('AC6 writes what the guest chose on /en, with no summary line', async () => {
    const { user } = renderTour();
    await user.type(dateField(), '2026-12-31');
    await user.click(screen.getByRole('button', { name: 'More passengers' }));
    await user.click(screen.getByRole('radio', { name: '7 seats' }));

    await user.click(submitButton());

    expect(openedMessage()).toBe(
      [
        "Hello Lantern Drivers, I'd like to book a day trip:",
        '• Tour: Hue City Tour – 3 Sites',
        '• Date: 31 Dec 2026',
        '• Passengers: 3',
        '• Car: 7-seat car',
      ].join('\n'),
    );
  });

  describe('AC7 the date', () => {
    it('starts empty, with min on today in Vietnam once the page has hydrated', () => {
      renderTour();

      expect(dateField()).toHaveValue('');
      expect(dateField()).toHaveAttribute('min', '2026-12-15');
      expect(dateField()).toHaveAttribute('autocomplete', 'off');
      expect(dateField()).not.toBeRequired();
    });

    it('opens WhatsApp when it is empty, with its line empty and no date in the summary', async () => {
      const { user } = renderTour('vi');

      await user.click(screen.getByRole('button', { name: /Nhắn WhatsApp/ }));

      expect(openedMessage()?.split('\n')).toEqual([
        'Xin chào Lantern Drivers, tôi muốn đặt tour trong ngày:',
        '• Tour: Huế City Tour – 3 Điểm',
        '• Ngày: ',
        '• Số khách: 2',
        '• Loại xe: Xe 4 chỗ',
        'Day trip request: Hue City Tour – 3 Sites, 2 passengers, 4-seat car.',
      ]);
    });

    it('refuses a day that has passed: the error in the language of the page, the focus, no WhatsApp and no event', async () => {
      const { user } = renderTour('vi');
      const date = screen.getByLabelText('Ngày (không bắt buộc)');
      await user.type(date, '2026-12-14');

      await user.click(screen.getByRole('button', { name: /Nhắn WhatsApp/ }));

      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(
        'Ngày này đã qua. Hãy chọn hôm nay hoặc ngày muộn hơn (giờ Việt Nam).',
      );
      expect(alert.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      expect(date).toHaveFocus();
      expect(date).toHaveAttribute('aria-invalid', 'true');
      expect(date).toHaveAttribute('aria-describedby', alert.id);
      expect(open).not.toHaveBeenCalled();
      expect(event).not.toHaveBeenCalled();
    });

    it('checks against today at the press, not at the load: a page left open overnight refuses yesterday', async () => {
      const { user } = renderTour();
      await user.type(dateField(), '2026-12-15');
      vi.mocked(Date.now).mockReturnValue(NOW + 24 * 60 * 60 * 1000);

      await user.click(submitButton());

      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(open).not.toHaveBeenCalled();
    });

    it('hides the error once the guest picks a day that has not passed', async () => {
      const { user } = renderTour();
      await user.type(dateField(), '2026-12-14');
      await user.click(submitButton());
      expect(screen.getByRole('alert')).toBeInTheDocument();

      await user.clear(dateField());
      await user.type(dateField(), '2026-12-16');

      expect(screen.queryByRole('alert')).toBeNull();
      expect(dateField()).not.toHaveAttribute('aria-invalid');
      expect(dateField()).not.toHaveAttribute('aria-describedby');
    });

    it('lets the browser check nothing itself, so its own bubble never shows in another language', () => {
      renderTour();

      expect(screen.getByRole('form')).toHaveAttribute('novalidate');
    });
  });

  describe('AC7 the passengers', () => {
    const count = () => screen.getByRole('spinbutton', { name: 'Passengers' });

    it('start at 2 and go down to 1, where "−" is off but keeps the focus', async () => {
      const { user } = renderTour();
      const fewer = screen.getByRole('button', { name: 'Fewer passengers' });
      expect(count()).toHaveValue(2);

      await user.click(fewer);
      await user.click(fewer);

      expect(count()).toHaveValue(1);
      expect(fewer).toHaveAttribute('aria-disabled', 'true');
      expect(fewer).toHaveFocus();
    });

    it('go up to 20, where "+" is off', async () => {
      const { user } = renderTour();
      const more = screen.getByRole('button', { name: 'More passengers' });
      await user.clear(count());
      await user.type(count(), '19');

      await user.click(more);
      await user.click(more);

      expect(count()).toHaveValue(20);
      expect(more).toHaveAttribute('aria-disabled', 'true');
    });

    it('come back to 20 or 1 when typed out of the range, on leaving the field or on Enter', async () => {
      const { user } = renderTour();

      await user.clear(count());
      await user.type(count(), '0');
      await user.tab();
      expect(count()).toHaveValue(1);

      await user.clear(count());
      await user.type(count(), '45{Enter}');
      expect(openedMessage()).toContain('• Passengers: 20\n');
      expect(count()).toHaveValue(20);
    });

    it('have two buttons that point at the number they change', () => {
      renderTour();

      for (const name of ['Fewer passengers', 'More passengers']) {
        const button = screen.getByRole('button', { name });
        expect(button).toHaveAttribute('aria-controls', count().id);
        expect(button).toHaveAttribute('type', 'button');
      }
      expect(count()).toHaveAttribute('min', '1');
      expect(count()).toHaveAttribute('max', '20');
    });
  });

  it('AC7 has the first car chosen, and only the cars of the tour', () => {
    renderTour('en', { ...TOUR, vehicleTypes: ['seat-7'] });

    expect(cars()).toEqual(['7 seats']);
    expect(screen.getByRole('radio', { name: '7 seats' })).toBeChecked();
  });

  it('AC7 sends generate_lead with whatsapp and the place of the form, and nothing the guest chose', async () => {
    const { user } = renderTour();
    await user.type(dateField(), '2026-12-31');

    await user.click(submitButton());

    expect(event).toHaveBeenCalledExactlyOnceWith('generate_lead', {
      lead_source: 'whatsapp',
      lead_location: 'day_trip_form',
    });
    expect(open.mock.invocationCallOrder[0]).toBeLessThan(event.mock.invocationCallOrder[0] ?? 0);
  });

  describe('before the page hydrates', () => {
    const page = (
      <NextIntlClientProvider locale="en" messages={enMessages}>
        {formOf('en', 'Book this day trip', [TOUR])}
      </NextIntlClientProvider>
    );
    let host: HTMLElement;

    beforeEach(() => {
      host = document.createElement('div');
      host.innerHTML = renderToString(page);
      document.body.append(host);
    });

    afterEach(() => {
      host.remove();
    });

    it('its button is a link to WhatsApp with no message, and the form has no action and no min', () => {
      const link = within(host).getByRole('link', { name: /Message on WhatsApp/ });

      expect(link).toHaveAttribute('href', WHATSAPP_HREF);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(host.querySelector('form')).not.toHaveAttribute('action');
      expect(host.querySelector('input[type="date"]')).not.toHaveAttribute('min');
      expect(host.querySelector('button[type="submit"]')).toBeNull();
    });

    it('AC6 sends what the form shows when the guest chose a car and a date before it hydrated', () => {
      const seven = host.querySelector<HTMLInputElement>('input[value="seat-7"]');
      const date = host.querySelector<HTMLInputElement>('input[type="date"]');
      if (!seven || !date) throw new Error('the form has no such field');
      seven.checked = true;
      date.value = '2026-12-31';

      let root: Root | undefined;
      act(() => {
        root = hydrateRoot(host, page);
      });
      const shown = { car: seven.checked, date: date.value };
      act(() => host.querySelector<HTMLButtonElement>('button[type="submit"]')?.click());

      expect(shown).toEqual({ car: true, date: '2026-12-31' });
      expect(openedMessage()).toContain('• Date: 31 Dec 2026\n');
      expect(openedMessage()).toContain('• Car: 7-seat car');
      act(() => root?.unmount());
    });
  });
});

describe('<TripBookingForm /> of the hourly packages', () => {
  it('AC12 has the packages in order, the first one chosen, with its cars', () => {
    renderPackages();

    const select = screen.getByRole('combobox', { name: 'Package' });
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['4 hours · up to 50 km', '8 hours · up to 100 km']);
    expect(select).toHaveDisplayValue('4 hours · up to 50 km');
    expect(cars()).toEqual(['4 seats', '7 seats']);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('AC12 changes the cars with the package, tells it, and falls back to the first car', async () => {
    const { user } = renderPackages();
    await user.click(screen.getByRole('radio', { name: '7 seats' }));

    await user.selectOptions(screen.getByRole('combobox'), '8 hours · up to 100 km');

    expect(cars()).toEqual(['4 seats']);
    expect(screen.getByRole('radio', { name: '4 seats' })).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('Car options updated');

    await user.selectOptions(screen.getByRole('combobox'), '4 hours · up to 50 km');
    expect(cars()).toEqual(['4 seats', '7 seats']);
    expect(screen.getByRole('radio', { name: '4 seats' })).toBeChecked();
  });

  it('AC12 keeps the car when the new package has it too', async () => {
    const { user } = renderWithProviders(
      formOf('en', 'Book a package', [
        ...PACKAGES,
        { subject: { kind: 'package', hours: 10, km: 120 }, vehicleTypes: ['seat-4', 'seat-7'] },
      ]),
    );
    await user.click(screen.getByRole('radio', { name: '7 seats' }));

    await user.selectOptions(screen.getByRole('combobox'), '10 hours · up to 120 km');

    expect(screen.getByRole('radio', { name: '7 seats' })).toBeChecked();
  });

  it('AC12 keeps two packages of the same hours and km apart, with no duplicate key for React', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user } = renderWithProviders(
      formOf('en', 'Book a package', [
        { subject: { kind: 'package', hours: 4, km: 50 }, vehicleTypes: ['seat-4', 'seat-7'] },
        { subject: { kind: 'package', hours: 4, km: 50 }, vehicleTypes: ['seat-7'] },
      ]),
    );
    const select = screen.getByRole('combobox', { name: 'Package' });
    expect(
      within(select)
        .getAllByRole<HTMLOptionElement>('option')
        .map(({ value, text }) => [value, text]),
    ).toEqual([
      ['0', '4 hours · up to 50 km'],
      ['1', '4 hours · up to 50 km'],
    ]);

    await user.selectOptions(select, '1');

    expect(select).toHaveValue('1');
    expect(cars()).toEqual(['7 seats']);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('AC12 writes the package chosen in the message', async () => {
    const { user } = renderPackages();
    await user.selectOptions(screen.getByRole('combobox'), '8 hours · up to 100 km');

    await user.click(submitButton());

    expect(openedMessage()?.split('\n').slice(0, 2)).toEqual([
      "Hello Lantern Drivers, I'd like to hire a car by the hour:",
      '• Package: 8 hours, up to 100 km',
    ]);
  });
});
