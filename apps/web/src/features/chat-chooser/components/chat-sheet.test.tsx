import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { ChatSheet, type ChatSheetContent } from '~/features/chat-chooser/components/chat-sheet';
import { trackLead } from '~/lib/analytics/lead';
import { type ChooserRequest, closeChooser, setPageMessage } from '~/lib/chat/chooser';
import { type ContactChannelValues } from '~/lib/site-settings/site-settings-schema';
import { act, fireEvent, renderWithProviders, screen, waitFor, within } from '~/testing/render';

// The app chooser (USR-BOOK01.2–.8 of PCAR-152): the apps in the order of the language (AC12), how it closes and what it
// does to the page behind it (AC13), the message of each app (AC14), WeChat (AC15) and its leads (AC17). The state it
// closes is lib/chat/chooser.ts's, whose own test gives the focus back. jsdom has no layout and no matchMedia: the test
// says how wide the screen is, and e2e/chat-chooser.spec.ts runs the real one.

vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));
vi.mock('~/lib/chat/chooser', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  closeChooser: vi.fn(),
}));
vi.mock('~/i18n/navigation', () => ({ getPathname: ({ href }: { href: string }) => href }));

const CHANNELS: ContactChannelValues = {
  whatsapp: '84905550100',
  kakaotalk: 'lanterndrivers.test',
  line: 'lanterndrivers.test',
  zalo: '84905550101',
  messenger: 'lanterndrivers.test',
  phone: '15555550102',
  wechat: 'lanterndrivers.wx',
};
const QR = { src: '/qr.jpg', srcSet: '/qr.jpg 1x, /qr-2x.jpg 2x', width: 140, height: 190 };

const scrollIntoView = vi.fn();
let widthListeners: (() => void)[] = [];
let isWide = true;

function setWide(wide: boolean) {
  isWide = wide;
  for (const listener of widthListeners) listener();
}

beforeEach(() => {
  isWide = true;
  widthListeners = [];
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return isWide;
    },
    addEventListener: (_type: string, listener: () => void) => widthListeners.push(listener),
    removeEventListener: (_type: string, listener: () => void) => {
      widthListeners = widthListeners.filter((candidate) => candidate !== listener);
    },
  }));
  Element.prototype.scrollIntoView = scrollIntoView;
  scrollIntoView.mockClear();
  vi.mocked(trackLead).mockClear();
  vi.mocked(closeChooser).mockClear();
});

afterEach(() => {
  act(() => setPageMessage(undefined));
  vi.unstubAllGlobals();
});

const REQUEST: ChooserRequest = { location: 'floating_button', opener: null, wechat: false };

function renderSheet({
  locale = 'en',
  request = {},
  ...content
}: { locale?: Locale; request?: Partial<ChooserRequest> } & Partial<ChatSheetContent> = {}) {
  const sheet = (change: Partial<ChooserRequest>) => (
    <>
      <main>
        <a href="#routes">Routes</a>
        <button type="button" aria-haspopup="dialog">
          Chat with us
        </button>
        <p>Text of the page</p>
      </main>
      <aside inert>Closed already</aside>
      <ChatSheet
        channels={CHANNELS}
        message="Hello"
        wechatQr={QR}
        {...content}
        request={{ ...REQUEST, ...change }}
      />
    </>
  );
  const rendered = renderWithProviders(sheet(request), { locale });
  return {
    ...rendered,
    dialog: screen.getByRole('dialog'),
    ask: (change: Partial<ChooserRequest>) => rendered.rerender(sheet(change)),
  };
}

const namesOf = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll('.ld-chooser__name')].map((name) => name.textContent);
const hrefOf = (name: RegExp) => screen.getByRole('link', { name }).getAttribute('href');
const wechatRow = () => screen.getByRole('button', { name: /WeChat lanterndrivers/ });
const qrCode = () => screen.queryByRole('img', { name: 'WeChat QR code' });

describe('<ChatSheet /> the apps', () => {
  it.each<[Locale, string[]]>([
    ['en', ['WhatsApp', 'Messenger', 'KakaoTalk', 'LINE', 'WeChat', 'Zalo', 'Call']],
    ['vi', ['Zalo', 'Messenger', 'WhatsApp', 'KakaoTalk', 'LINE', 'WeChat', 'Gọi điện']],
    ['ko', ['KakaoTalk', 'WhatsApp', 'LINE', 'Messenger', 'WeChat', 'Zalo', '전화하기']],
    ['zh', ['WeChat', 'WhatsApp', 'LINE', 'Messenger', 'KakaoTalk', 'Zalo', '致电']],
    ['ja', ['LINE', 'WhatsApp', 'Messenger', 'KakaoTalk', 'WeChat', 'Zalo', '電話する']],
    ['fr', ['WhatsApp', 'Messenger', 'KakaoTalk', 'LINE', 'WeChat', 'Zalo', 'Appeler']],
  ])('AC12 has the apps in the order of /%s, the first one suggested', (locale, names) => {
    const { dialog } = renderSheet({ locale });

    expect(namesOf(dialog)).toEqual(names);
    const suggested = dialog.querySelectorAll('.ld-chooser__row--suggested');
    expect(suggested).toHaveLength(1);
    expect(suggested[0]).toHaveTextContent(names[0] ?? '');
  });

  it('AC12 leaves out a channel that is off, and suggests the first one left', () => {
    const { dialog } = renderSheet({
      channels: { zalo: '84905550101', line: 'lanterndrivers.test' },
    });

    expect(namesOf(dialog)).toEqual(['LINE', 'Zalo']);
    expect(screen.getByText('Suggested for you')).toBeInTheDocument();
    expect(screen.getByText('Other apps')).toBeInTheDocument();
  });

  it('AC12 has no "Other apps" with one channel', () => {
    renderSheet({ channels: { phone: '15555550102' } });

    expect(screen.queryByText('Other apps')).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('AC12 names each row with the app, its number or ID, and the new tab it opens', () => {
    renderSheet();

    expect(
      screen.getByRole('link', { name: 'WhatsApp +84 905 550 100 (opens in a new tab)' }),
    ).toHaveAttribute('target', '_blank');
    expect(
      screen.getByRole('link', { name: 'LINE @lanterndrivers.test (opens in a new tab)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Call +15555550102' })).not.toHaveAttribute('target');
  });

  it('AC14 opens the apps that take one with the opening message of the site', () => {
    renderSheet();

    expect(hrefOf(/WhatsApp/)).toBe('https://wa.me/84905550100?text=Hello');
    expect(hrefOf(/Messenger/)).toBe('https://m.me/lanterndrivers.test?text=Hello');
    expect(hrefOf(/LINE/)).toBe('https://line.me/R/oaMessage/%40lanterndrivers.test/?Hello');
    expect(hrefOf(/Zalo/)).toBe('https://zalo.me/0905550101');
  });

  it('AC14 has the message of the page of a route or a tour in its place', () => {
    act(() => setPageMessage('Hello\n• From: Hue'));
    renderSheet();

    expect(hrefOf(/WhatsApp/)).toBe(
      'https://wa.me/84905550100?text=Hello%0A%E2%80%A2%20From%3A%20Hue',
    );
  });

  it('AC4 of PCAR-154 has the message of the button that opened it, before the one of the page', () => {
    act(() => setPageMessage('Hello\n• From: Hue'));
    const { ask } = renderSheet({
      request: { location: 'cars_ask', message: 'Hello, 4-seat car' },
    });

    expect(hrefOf(/WhatsApp/)).toBe('https://wa.me/84905550100?text=Hello%2C%204-seat%20car');

    ask({ location: 'floating_button' });
    expect(hrefOf(/WhatsApp/)).toBe(
      'https://wa.me/84905550100?text=Hello%0A%E2%80%A2%20From%3A%20Hue',
    );
  });

  it('AC14 opens an empty chat when the language has no opening message', () => {
    renderSheet({ message: undefined });

    expect(hrefOf(/WhatsApp/)).toBe('https://wa.me/84905550100');
  });

  it('AC17 sends the lead of the app chosen, with the place of the button that opened the chooser, and stays open', () => {
    renderSheet({ request: { location: 'mobile_menu' } });
    expect(trackLead).not.toHaveBeenCalled();
    const row = screen.getByRole('link', { name: /Zalo/ });
    // jsdom cannot open a link.
    row.addEventListener('click', (event) => event.preventDefault());

    fireEvent.click(row);

    expect(trackLead).toHaveBeenCalledExactlyOnceWith('zalo', 'mobile_menu');
    expect(closeChooser).not.toHaveBeenCalled();
  });
});

describe('<ChatSheet /> as a dialog', () => {
  it('AC13 is named by its title and opens with the focus on its close button', () => {
    renderSheet({ locale: 'vi' });

    expect(screen.getByRole('dialog', { name: 'Nhắn cho chúng tôi' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đóng' })).toHaveFocus();
  });

  it('AC13 closes with its close button and with Escape', async () => {
    const { user } = renderSheet();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(closeChooser).toHaveBeenCalledOnce();

    await user.keyboard('{Escape}');
    expect(closeChooser).toHaveBeenCalledTimes(2);
  });

  it('AC13 leaves the page free from 900 px', () => {
    const { dialog } = renderSheet();

    expect(dialog).toHaveAttribute('aria-modal', 'false');
    expect(screen.getByRole('main')).not.toHaveAttribute('inert');
  });

  it('AC13 closes from 900 px with a click outside, and gives the focus back unless the click has moved it', async () => {
    const { user } = renderSheet();

    await user.click(screen.getByText('Text of the page'));
    expect(closeChooser).toHaveBeenLastCalledWith({ returnFocus: true });

    screen.getByRole('link', { name: 'Routes' }).addEventListener('click', (event) => {
      event.preventDefault();
    });
    await user.click(screen.getByRole('link', { name: 'Routes' }));
    expect(closeChooser).toHaveBeenLastCalledWith({ returnFocus: false });
  });

  it('AC13 stays open from 900 px on a click inside it, or on another button that opens it', async () => {
    const { user } = renderSheet();

    await user.click(screen.getByText('Suggested for you'));
    await user.click(screen.getByRole('button', { name: 'Chat with us' }));

    expect(closeChooser).not.toHaveBeenCalled();
  });

  it('AC13 is modal under 900 px: the page behind it is inert until it closes', () => {
    isWide = false;
    const { dialog, unmount } = renderSheet();
    const page = screen.getByText('Text of the page').parentElement;
    const closedAlready = screen.getByText('Closed already');

    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(page).toHaveAttribute('inert');
    expect(dialog).not.toHaveAttribute('inert');

    act(() => setWide(true));
    expect(dialog).toHaveAttribute('aria-modal', 'false');
    expect(page).not.toHaveAttribute('inert');
    // What was inert before the chooser stays so.
    expect(closedAlready).toHaveAttribute('inert');
    unmount();
    expect(widthListeners).toEqual([]);
  });

  it('AC13 closes under 900 px with a tap on the scrim', async () => {
    isWide = false;
    const { user, container } = renderSheet();
    const scrim = container.querySelector('.ld-chooser__scrim');
    if (scrim === null) throw new Error('no scrim');

    await user.click(scrim);

    expect(closeChooser).toHaveBeenCalledOnce();
  });

  it('AC13 keeps Tab inside the sheet under 900 px, and lets it out from 900 px', () => {
    isWide = false;
    renderSheet();
    const close = screen.getByRole('button', { name: 'Close' });
    const last = screen.getByRole('link', { name: /Call/ });

    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();

    act(() => setWide(true));
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(last).toHaveFocus();
  });
});

describe('<ChatSheet /> WeChat', () => {
  it('AC15 opens and closes its section with its row, and has no code on the page before', async () => {
    const { user } = renderSheet();
    expect(wechatRow()).toHaveAttribute('aria-expanded', 'false');
    expect(qrCode()).not.toBeInTheDocument();

    await user.click(wechatRow());

    expect(wechatRow()).toHaveAttribute('aria-expanded', 'true');
    const section = document.getElementById(wechatRow().getAttribute('aria-controls') ?? '');
    if (section === null) throw new Error('no section of WeChat');
    expect(within(section).getByRole('img', { name: 'WeChat QR code' })).toHaveAttribute(
      'src',
      '/qr.jpg',
    );
    expect(section).toHaveTextContent('Scan the code in WeChat, or search the ID.');
    expect(section).toHaveTextContent('In WeChat: tap +, then Scan');
    expect(within(section).getByText('lanterndrivers.wx')).toBeInTheDocument();

    await user.click(wechatRow());
    expect(wechatRow()).toHaveAttribute('aria-expanded', 'false');
    expect(qrCode()).not.toBeInTheDocument();
  });

  it('AC17 sends its lead when the section opens, and nothing when it closes or for Copy ID', async () => {
    const { user } = renderSheet();

    await user.click(wechatRow());
    await user.click(screen.getByRole('button', { name: 'Copy ID' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('ID copied'));
    await user.click(wechatRow());

    expect(trackLead).toHaveBeenCalledExactlyOnceWith('wechat', 'floating_button');
  });

  it('AC15 opens at WeChat for a button of WeChat: the section open, in view, and the focus on its row', () => {
    renderSheet({ request: { location: 'footer', wechat: true } });

    expect(wechatRow()).toHaveAttribute('aria-expanded', 'true');
    expect(wechatRow()).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledOnce();
    // The button that opened it has sent the lead (lib/chat/chooser.ts).
    expect(trackLead).not.toHaveBeenCalled();
  });

  it('AC15 goes to WeChat when a button of WeChat asks for the open chooser', () => {
    const { ask } = renderSheet();

    ask({ location: 'footer', wechat: true });

    expect(wechatRow()).toHaveAttribute('aria-expanded', 'true');
    expect(wechatRow()).toHaveFocus();
  });

  it('AC15 has the ID alone with no code, and no word about scanning', () => {
    renderSheet({ request: { wechat: true }, wechatQr: null });

    expect(qrCode()).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/scan/i);
    expect(screen.getByText(/Search the ID in WeChat\.$/)).toBeInTheDocument();
  });

  it('AC15 falls back to the ID alone when the code does not load', () => {
    renderSheet({ request: { wechat: true } });
    const image = qrCode();
    if (image === null) throw new Error('no code');

    fireEvent.error(image);

    expect(qrCode()).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/scan/i);
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
  });

  it('AC12 suggests WeChat first on /zh, with its section under it', () => {
    const { dialog } = renderSheet({ locale: 'zh', request: { wechat: true } });

    const row = dialog.querySelector('.ld-chooser__row--suggested');
    expect(row).toHaveAttribute('aria-expanded', 'true');
    expect(row?.nextElementSibling).toHaveClass('ld-chooser__wechat');
  });
});
