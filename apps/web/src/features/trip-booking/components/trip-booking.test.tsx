import { type Messages } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { siteDefaults } from '~/config/site-defaults';
import { TripBooking } from '~/features/trip-booking/components/trip-booking';
import { getSiteSettings } from '~/lib/site-settings/get-site-settings';
import { type SiteSettings } from '~/lib/site-settings/site-settings-schema';
import { renderWithProviders, screen } from '~/testing/render';

// The server part of the WhatsApp form of a tour (Epic PCAR-104, Story PCAR-117; USR-TRIP02.15): it reads the WhatsApp
// channel and the brand of the configuration, gives the form the English summary line on every page but /en (AC6), and
// renders nothing when WhatsApp has no valid number (AC7).

vi.mock('~/lib/site-settings/get-site-settings', () => ({ getSiteSettings: vi.fn() }));
// The messages of the request, which next-intl reads in a server component only: the real file of the language.
vi.mock('next-intl/server', () => ({
  getMessages: ({ locale }: { locale: Locale }) =>
    import(`../../../../messages/${locale}.json`).then(
      (file: { default: Messages }) => file.default,
    ),
}));

const settings = (whatsapp?: string): SiteSettings => ({
  ...siteDefaults,
  // The forms write a message of their own: the opening message never goes into their link (AC14 of PCAR-152).
  openingMessages: { en: 'Hello {brand}.', vi: 'Xin chào {brand}.' },
  contactChannels: whatsapp === undefined ? { zalo: '84905123456' } : { whatsapp },
});

const booking = (locale: Locale) =>
  TripBooking({
    locale,
    title: 'Book this day trip',
    options: [
      {
        subject: { kind: 'tour', name: 'Tour DMZ từ Huế', nameEn: 'DMZ Tour from Hue' },
        vehicleTypes: ['seat-4'],
      },
    ],
    location: 'day_trip_form',
    className: 'beside-the-prices',
  });

/** Renders what the server component gives, as the page does, and gives the message its button opens. */
async function messageOn(locale: Locale): Promise<string[]> {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const { user } = renderWithProviders(<>{await booking(locale)}</>, { locale });
  await user.click(screen.getByRole('button', { name: /WhatsApp/ }));
  const url = new URL(String(open.mock.calls[0]?.[0]));
  expect(`${url.origin}${url.pathname}`).toBe('https://wa.me/15555550100');
  return (url.searchParams.get('text') ?? '').split('\n');
}

beforeEach(() => {
  vi.mocked(getSiteSettings).mockResolvedValue(settings('15555550100'));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('<TripBooking />', () => {
  it('AC6 writes the brand and the number of the configuration, and the English summary on /vi', async () => {
    const lines = await messageOn('vi');

    expect(lines[0]).toBe('Xin chào Lantern Drivers, tôi muốn đặt tour trong ngày:');
    expect(lines.at(-1)).toBe('Day trip request: DMZ Tour from Hue, 2 passengers, 4-seat car.');
  });

  it('AC6 gives no summary line on /en', async () => {
    expect((await messageOn('en')).at(-1)).toBe('• Car: 4-seat car');
  });

  it('takes the place the page gives it, by its class', async () => {
    renderWithProviders(<>{await booking('en')}</>);

    expect(screen.getByRole('form')).toHaveClass('ld-booking', 'beside-the-prices');
  });

  it.each([
    ['has no value', undefined],
    ['holds no E.164 number', '+84 905 123 456'],
  ])('AC7 renders nothing when WhatsApp %s', async (_case, whatsapp) => {
    vi.mocked(getSiteSettings).mockResolvedValue(settings(whatsapp));

    expect(await booking('en')).toBeNull();
  });
});
