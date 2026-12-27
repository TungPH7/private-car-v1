import { describe, expect, it, vi } from 'vitest';

import { ContactBar } from '~/features/routes/components/contact-bar';
import { trackLead } from '~/lib/analytics/lead';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52. The contact bar at the bottom of a route page (USR-ROUT02.21; AC21), and of the page of a tour of Epic
// PCAR-104 (USR-TRIP02.25): a nav named "Contact" with the chat buttons of the configuration in one row, the first one
// the primary button; each opens its channel at once, with no message written in advance, and sends generate_lead with
// the lead_location of the bar. No bar when no channel has a value.

// The chat buttons send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const ALL_CHANNELS = buildContactLinks({
  whatsapp: '15555550100',
  kakaotalk: 'lantern',
  line: 'lantern',
  zalo: '15555550101',
  wechat: 'lantern',
  messenger: 'lantern',
  phone: '15555550102',
});

describe('<ContactBar />', () => {
  it('AC21 is a nav named "Contact" in the language of the page', () => {
    renderWithProviders(<ContactBar contactLinks={ALL_CHANNELS} location="route_contact_bar" />, {
      locale: 'vi',
    });

    expect(screen.getByRole('navigation', { name: 'Liên hệ' })).toHaveClass('ld-contactbar');
  });

  it('holds its buttons in a row of their own, which scrolls and fades at its end while the bar stays solid', () => {
    renderWithProviders(<ContactBar contactLinks={ALL_CHANNELS} location="route_contact_bar" />);

    const row = screen.getByRole('navigation').firstElementChild;
    expect(row).toHaveClass('ld-contactbar__row');
    expect(row?.children).toHaveLength(ALL_CHANNELS.length);
  });

  it('AC21 has a button for every channel of the configuration, in the order of the page, even more than three', () => {
    renderWithProviders(<ContactBar contactLinks={ALL_CHANNELS} location="route_contact_bar" />);

    const row = screen.getByRole('navigation', { name: 'Contact' }).firstElementChild;
    expect(
      [...(row?.children ?? [])].map((control) => [
        control.textContent,
        control.getAttribute('href'),
      ]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['KakaoTalk', 'https://pf.kakao.com/lantern/chat'],
      ['LINE', 'https://line.me/R/ti/p/%40lantern'],
      // WeChat opens the app chooser (AC15 of PCAR-152).
      ['WeChat', null],
      ['Zalo', 'https://zalo.me/15555550101'],
      ['Messenger', 'https://m.me/lantern'],
      ['Call', 'tel:+15555550102'],
    ]);
  });

  it('makes the first button, WhatsApp when it has a value, the primary one, and the others chat buttons', () => {
    renderWithProviders(<ContactBar contactLinks={ALL_CHANNELS} location="route_contact_bar" />);

    const [first, ...others] = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(first).toHaveClass('ld-btn', 'ld-btn--primary');
    for (const other of others) expect(other).toHaveClass('ld-chat__btn');
  });

  it('makes the first channel there the primary button when WhatsApp has no value', () => {
    renderWithProviders(
      <ContactBar
        contactLinks={buildContactLinks({ phone: '15555550102' })}
        location="route_contact_bar"
      />,
      {
        locale: 'vi',
      },
    );

    expect(screen.getByRole('link', { name: 'Gọi điện' })).toHaveClass('ld-btn--primary');
  });

  it('AC21 opens a chat app in a new tab, and a call on the page', () => {
    renderWithProviders(<ContactBar contactLinks={ALL_CHANNELS} location="route_contact_bar" />);

    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Call' })).not.toHaveAttribute('target');
  });

  it.each(['route_contact_bar', 'day_trip_contact_bar'] as const)(
    'sends generate_lead with %s, the lead_location it is given, when a button is clicked',
    (location) => {
      renderWithProviders(<ContactBar contactLinks={ALL_CHANNELS} location={location} />);

      fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));
      fireEvent.click(screen.getByRole('link', { name: 'LINE' }));

      expect(vi.mocked(trackLead).mock.calls).toEqual([
        ['whatsapp', location],
        ['line', location],
      ]);
    },
  );

  it('is not there when no channel has a value', () => {
    const { container } = renderWithProviders(
      <ContactBar contactLinks={[]} location="route_contact_bar" />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
