import { describe, expect, it, vi } from 'vitest';

import { SiteFooter } from '~/features/site/components/site-footer';
import { trackLead } from '~/lib/analytics/lead';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// The footer of the web (USR-HOME01.14, USR-HOME01.15, USR-HOME01.19 of PCAR-8): the brand block, the chat buttons and
// the copyright line, every brand value from the configuration (AC30), and no button for a channel with no value
// (AC31).

// AC36: the contact links send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const allChannels = buildContactLinks({
  whatsapp: '15555550100',
  zalo: '15555550101',
  phone: '15555550102',
  messenger: 'lanterndrivers.test',
  kakaotalk: 'lanterndrivers.test',
  line: 'lanterndrivers.test',
});

describe('<SiteFooter />', () => {
  it('is the contentinfo landmark of the page', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('shows the brand name of the configuration as the wordmark, linked to the home page of the language', () => {
    renderWithProviders(<SiteFooter brandName="Hoi An Cars" contactLinks={[]} year={2027} />, {
      locale: 'vi',
    });

    expect(screen.getByRole('link', { name: 'Hoi An Cars' })).toHaveAttribute('href', '/vi');
  });

  it('describes the area it serves, in the language of the page', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    expect(
      screen.getByText(
        'Private cars with local drivers in Da Nang, Hoi An, Hue, Quang Tri and Quang Binh.',
      ),
    ).toBeInTheDocument();
  });

  it('writes the copyright line with the year and the brand name of the configuration', () => {
    renderWithProviders(<SiteFooter brandName="Hoi An Cars" contactLinks={[]} year={2027} />);

    expect(screen.getByText('© 2027 Hoi An Cars')).toBeInTheDocument();
  });

  it('AC19 holds the theme switch in its bottom row, after the copyright line', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    const themeSwitch = within(screen.getByRole('contentinfo')).getByRole('group', {
      name: 'Theme',
    });
    const copyright = screen.getByText('© 2027 Lantern Drivers');
    expect(themeSwitch.parentElement).toBe(copyright.parentElement);
    expect(copyright.compareDocumentPosition(themeSwitch)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('lists a button for each channel, in the order of the design, with its link', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={allChannels} year={2027} />,
    );

    const links = within(screen.getByRole('list')).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['KakaoTalk', 'https://pf.kakao.com/lanterndrivers.test'],
      ['LINE', 'https://line.me/R/ti/p/@lanterndrivers.test'],
      ['Zalo', 'https://zalo.me/15555550101'],
      ['Messenger', 'https://m.me/lanterndrivers.test'],
      ['Call', 'tel:+15555550102'],
    ]);
  });

  it('opens a chat app in a new tab, and a call on the same page', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={allChannels} year={2027} />,
    );

    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
    expect(screen.getByRole('link', { name: 'Call' })).not.toHaveAttribute('target');
  });

  it('AC36 a click on each chat button sends generate_lead for its channel from the footer', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={allChannels} year={2027} />,
    );

    for (const link of within(screen.getByRole('list')).getAllByRole('link')) {
      // jsdom cannot open the link: stop it once the click has reached the link.
      link.addEventListener('click', (event) => event.preventDefault());
      fireEvent.click(link);
    }

    expect(vi.mocked(trackLead).mock.calls).toEqual([
      ['whatsapp', 'footer'],
      ['kakaotalk', 'footer'],
      ['line', 'footer'],
      ['zalo', 'footer'],
      ['messenger', 'footer'],
      ['phone', 'footer'],
    ]);
  });

  it('names the call button in the language of the page, and keeps the names of the chat apps', () => {
    renderWithProviders(
      <SiteFooter brandName="Lantern Drivers" contactLinks={allChannels} year={2027} />,
      { locale: 'vi' },
    );

    expect(screen.getByRole('link', { name: 'Gọi điện' })).toHaveAttribute(
      'href',
      'tel:+15555550102',
    );
    expect(screen.getByRole('link', { name: 'KakaoTalk' })).toBeInTheDocument();
  });

  it('AC31 shows only the channels that have a value', () => {
    renderWithProviders(
      <SiteFooter
        brandName="Lantern Drivers"
        contactLinks={buildContactLinks({ line: 'lanterndrivers.test' })}
        year={2027}
      />,
    );

    expect(within(screen.getByRole('list')).getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'WhatsApp' })).not.toBeInTheDocument();
  });

  it('AC31 has no list of chat buttons when no channel has a value', () => {
    renderWithProviders(<SiteFooter brandName="Lantern Drivers" contactLinks={[]} year={2027} />);

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});
