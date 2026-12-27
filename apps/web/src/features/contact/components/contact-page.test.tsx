import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { siteDefaults } from '~/config/site-defaults';
import { ContactPage, type ContactPageProps } from '~/features/contact/components/contact-page';
import { trackLead } from '~/lib/analytics/lead';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// The Contact page (USR-INFO02 of PCAR-152; AC10, AC11): a card for each channel that shows, with its number or ID; the
// address, the hours and the email; the map with its plain link; the call to action. A part with no value is not there.

vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const MESSAGE = 'Hello Lantern Drivers.';

const SETTINGS: ContactPageProps['settings'] = {
  contactChannels: {
    whatsapp: '15555550100',
    zalo: '84000000001',
    phone: '15555550102',
    messenger: 'lanterndrivers.test',
    kakaotalk: 'lanterndrivers.test',
    line: 'lanterndrivers.test',
    wechat: 'lanterndrivers.wx',
  },
  wechatQr: { key: 'a'.repeat(32), width: 828, height: 1124 },
  contactInfo: {
    address: '1 Đường Thử, Huế, Việt Nam',
    mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m14!1m12',
    replyHours: { from: '06:00', to: '22:00' },
    email: 'hello@lanterndrivers.test',
  },
};

const renderPage = (change: Partial<ContactPageProps['settings']> = {}, locale: Locale = 'en') =>
  renderWithProviders(<ContactPage settings={{ ...SETTINGS, ...change }} message={MESSAGE} />, {
    locale,
  });

const withInfo = (change: Partial<typeof SETTINGS.contactInfo>) => ({
  contactInfo: { ...SETTINGS.contactInfo, ...change },
});

const headings = () => screen.getAllByRole('heading').map((heading) => heading.textContent);

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('<ContactPage />', () => {
  it('AC10 has one H1, the lead, and the H2s of its blocks in the order of the design', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Contact our private drivers',
    );
    expect(
      screen.getByText(/^Message our drivers in Da Nang, Hoi An and Hue on the app you use, or/),
    ).toBeInTheDocument();
    expect(headings()).toEqual([
      'Contact our private drivers',
      'Chat apps and phone',
      'Address and hours',
      'Ready when you are',
    ]);
  });

  it('has the breadcrumb Home, then Contact, the page in view', () => {
    renderPage({}, 'vi');

    const trail = within(screen.getByRole('navigation', { name: 'Vị trí trang' }));
    expect(trail.getByRole('link', { name: 'Trang chủ' })).toHaveAttribute('href', '/vi');
    expect(trail.getByText('Liên hệ')).toHaveAttribute('aria-current', 'page');
  });

  it('AC10, AC14 has a card for each channel in the order of the design, with its number or ID and the ready message', () => {
    renderPage();

    const cards = within(screen.getByRole('region', { name: 'Chat apps and phone' }));
    const text = encodeURIComponent(MESSAGE);
    expect(
      cards.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp +15555550100', `https://wa.me/15555550100?text=${text}`],
      ['Zalo +84 000 000 001', 'https://zalo.me/0000000001'],
      ['Messenger m.me/lanterndrivers.test', `https://m.me/lanterndrivers.test?text=${text}`],
      ['KakaoTalk lanterndrivers.test', 'https://pf.kakao.com/lanterndrivers.test/chat'],
      ['LINE @lanterndrivers.test', `https://line.me/R/oaMessage/%40lanterndrivers.test/?${text}`],
      ['Call us +15555550102', 'tel:+15555550102'],
    ]);
    expect(cards.getAllByRole('listitem').at(-1)).toHaveTextContent('WeChat');
  });

  it('AC10 has the whole QR code of WeChat with its name, the ID and Copy ID', () => {
    renderPage();

    const code = screen.getByRole('img', { name: 'WeChat QR code' });
    expect(code).toHaveAttribute('loading', 'lazy');
    expect(code).toHaveAttribute('width', '828');
    expect(code).toHaveAttribute('height', '1124');
    expect(code).toHaveAttribute('sizes', '320px');
    expect(screen.getByText('lanterndrivers.wx')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
    expect(screen.getByText(/^Scan the code in WeChat/)).toBeInTheDocument();
  });

  it('AC10 keeps the ID of WeChat when there is no QR code, and says to search it', () => {
    renderPage({ wechatQr: null });

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('Search our ID in WeChat.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
  });

  it('AC10 leaves out the phone in the words when it does not show', () => {
    renderPage({ contactChannels: { whatsapp: '15555550100' } });

    expect(screen.getByRole('heading', { name: 'Chat apps' })).toBeInTheDocument();
    expect(screen.queryByText(/or call/)).toBeNull();
    expect(screen.queryByText('WeChat')).toBeNull();
  });

  it('AC10 has neither the cards nor the call to action when no channel shows', () => {
    renderPage({ contactChannels: {} });

    expect(headings()).toEqual(['Contact our private drivers', 'Address and hours']);
  });

  it('AC10 writes the address word for word, the hours in the language of the page, and the email as a link', () => {
    renderPage({}, 'ko');

    const card = within(screen.getByRole('region', { name: '주소와 응답 시간' }));
    expect(card.getByText('1 Đường Thử, Huế, Việt Nam')).toBeInTheDocument();
    expect(card.getByText('매일 06:00–22:00 (GMT+7)')).toBeInTheDocument();
    expect(card.getByRole('link', { name: 'hello@lanterndrivers.test' })).toHaveAttribute(
      'href',
      'mailto:hello@lanterndrivers.test',
    );
  });

  it.each([
    ['address', ['We reply', 'Email']],
    ['replyHours', ['Address', 'Email']],
    ['email', ['Address', 'We reply']],
  ] as const)('AC10 leaves out the line of the %s alone when it has no value', (field, names) => {
    renderPage(withInfo({ [field]: null }));

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual(names);
  });

  it('AC10 has no card of details when none has a value', () => {
    renderPage({ contactInfo: siteDefaults.contactInfo });

    expect(headings()).toEqual([
      'Contact our private drivers',
      'Chat apps and phone',
      'Ready when you are',
    ]);
  });

  it('AC11 has "Open in Google Maps" as a plain link to the address, beside "Show map"', () => {
    renderPage();

    const open = screen.getByRole('link', { name: 'Open in Google Maps' });
    expect(open).toHaveAttribute(
      'href',
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('1 Đường Thử, Huế, Việt Nam')}`,
    );
    expect(open).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('button', { name: 'Show map' })).toBeInTheDocument();
  });

  it.each(['address', 'mapEmbedUrl'] as const)(
    'AC11 has no map and no link to it without the %s',
    (field) => {
      renderPage(withInfo({ [field]: null }));

      expect(screen.queryByRole('button', { name: 'Show map' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Open in Google Maps' })).toBeNull();
    },
  );

  it('AC17 sends generate_lead with the place of the card or of the call to action', () => {
    renderPage();
    const [card, button] = screen.getAllByRole('link', { name: /^WhatsApp/ });

    fireEvent.click(card as HTMLElement);
    fireEvent.click(button as HTMLElement);

    expect(vi.mocked(trackLead).mock.calls).toEqual([
      ['whatsapp', 'contact_channels'],
      ['whatsapp', 'contact_cta'],
    ]);
  });
});
