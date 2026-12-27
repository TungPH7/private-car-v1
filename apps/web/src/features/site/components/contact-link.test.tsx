import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ContactLink } from '~/features/site/components/contact-link';
import { trackLead } from '~/lib/analytics/lead';
import { openChooser } from '~/lib/chat/chooser';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen } from '~/testing/render';

// The link of one contact channel (USR-HOME01.6, .7, .15 of PCAR-8): a click sends the generate_lead of its channel and
// its place, and the channel opens at once, as the link does by itself (AC36). The event itself is lead.ts's.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));
vi.mock('~/lib/chat/chooser', () => ({ openChooser: vi.fn() }));

/** The link of a channel with a well-formed value. */
function linkOf(channel: 'whatsapp' | 'phone' | 'line' | 'wechat') {
  const links = buildContactLinks(
    {
      whatsapp: '15555550100',
      phone: '15555550102',
      line: 'lanterndrivers.test',
      wechat: 'lanterndrivers.test',
    },
    channel === 'line' ? { message: 'Hello' } : {},
  );
  const link = links.find((candidate) => candidate.channel === channel);
  if (link === undefined) throw new Error(`no link for ${channel}`);
  return link;
}

const whatsapp = linkOf('whatsapp');
const phone = linkOf('phone');
const line = linkOf('line');
const wechat = linkOf('wechat');

const COMPUTER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36';
const PHONE = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0.0.0 Mobile Safari/537.36';

function onDevice(userAgent: string) {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);
}

/** Whether the click on the link was left to open the link, read after React has handled it. */
let clickWasPrevented: boolean | undefined;
/** The link the click would open, once React has handled it. */
let clickedHref: string | undefined;
function recordClick(event: MouseEvent) {
  clickWasPrevented = event.defaultPrevented;
  clickedHref = event.target instanceof Element ? event.target.closest('a')?.href : undefined;
  // jsdom cannot open a link: the test stops it here, after the link has had its click.
  event.preventDefault();
}

beforeEach(() => {
  clickWasPrevented = undefined;
  clickedHref = undefined;
  vi.mocked(trackLead).mockClear();
  document.addEventListener('click', recordClick);
});

afterEach(() => {
  document.removeEventListener('click', recordClick);
  vi.restoreAllMocks();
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

  it('AC14 opens the page of the LINE account on a computer, where LINE takes no message', () => {
    onDevice(COMPUTER);
    renderWithProviders(<ContactLink link={line} location="footer" />);
    const link = screen.getByRole('link', { name: 'LINE' });
    expect(link).toHaveAttribute('href', line.href);

    fireEvent.click(link);

    expect(clickedHref).toBe('https://line.me/R/ti/p/%40lanterndrivers.test');
    expect(clickWasPrevented).toBe(false);
    expect(trackLead).toHaveBeenCalledExactlyOnceWith('line', 'footer');
  });

  it('AC14 opens LINE on a computer the same way with the middle button of the mouse', () => {
    onDevice(COMPUTER);
    renderWithProviders(<ContactLink link={line} location="footer" />);
    const link = screen.getByRole('link', { name: 'LINE' });

    fireEvent(link, new MouseEvent('auxclick', { bubbles: true, button: 1 }));

    expect(link).toHaveAttribute('href', 'https://line.me/R/ti/p/%40lanterndrivers.test');
  });

  it('AC14 keeps the message of LINE on a phone', () => {
    onDevice(PHONE);
    renderWithProviders(<ContactLink link={line} location="footer" />);

    fireEvent.click(screen.getByRole('link', { name: 'LINE' }));

    expect(clickedHref).toBe('https://line.me/R/oaMessage/%40lanterndrivers.test/?Hello');
  });

  it('AC15 opens the app chooser at WeChat, with the place of the button, and sends no lead of its own', () => {
    renderWithProviders(<ContactLink link={wechat} location="footer" />, { locale: 'ko' });
    const button = screen.getByRole('button', { name: 'WeChat' });

    fireEvent.click(button);

    expect(openChooser).toHaveBeenCalledExactlyOnceWith(
      { location: 'footer', opener: button, wechat: true },
      '/ko/contact',
    );
    expect(trackLead).not.toHaveBeenCalled();
  });
});
