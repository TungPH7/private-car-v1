import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ContactLink } from '~/features/site/components/contact-link';
import { trackLead } from '~/lib/analytics/lead';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen } from '~/testing/render';

// The link of one contact channel (USR-HOME01.6, .7, .15 of PCAR-8): a click sends the generate_lead of its channel and
// its place, and the channel opens at once, as the link does by itself (AC36). The event itself is lead.ts's.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

/** The link of a channel with a well-formed value. */
function linkOf(channel: 'whatsapp' | 'phone') {
  const links = buildContactLinks({ whatsapp: '15555550100', phone: '15555550102' });
  const link = links.find((candidate) => candidate.channel === channel);
  if (link === undefined) throw new Error(`no link for ${channel}`);
  return link;
}

const whatsapp = linkOf('whatsapp');
const phone = linkOf('phone');

/** Whether the click on the link was left to open the link, read after React has handled it. */
let clickWasPrevented: boolean | undefined;
function recordClick(event: MouseEvent) {
  clickWasPrevented = event.defaultPrevented;
  // jsdom cannot open a link: the test stops it here, after the link has had its click.
  event.preventDefault();
}

beforeEach(() => {
  clickWasPrevented = undefined;
  document.addEventListener('click', recordClick);
});

afterEach(() => {
  document.removeEventListener('click', recordClick);
});

describe('<ContactLink />', () => {
  it('AC36 sends generate_lead with the channel and the place of the click', () => {
    renderWithProviders(<ContactLink link={whatsapp} location="footer" />);

    fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));

    expect(trackLead).toHaveBeenCalledExactlyOnceWith('whatsapp', 'footer');
  });

  it('AC36 sends the place it is given, such as the header', () => {
    renderWithProviders(
      <ContactLink link={phone} location="header">
        Call
      </ContactLink>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Call' }));

    expect(trackLead).toHaveBeenCalledExactlyOnceWith('phone', 'header');
  });

  it('AC36 lets the link open at once: the click is not held back for the event', () => {
    renderWithProviders(<ContactLink link={whatsapp} location="mobile_menu" />);

    fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));

    expect(clickWasPrevented).toBe(false);
  });

  it('keeps the link of the channel: a chat app in a new tab, a call on the same page', () => {
    renderWithProviders(
      <>
        <ContactLink link={whatsapp} location="footer" />
        <ContactLink link={phone} location="footer" />
      </>,
    );

    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/15555550100',
    );
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+15555550102');
    expect(screen.getByRole('link', { name: 'Call' })).not.toHaveAttribute('target');
  });
});
