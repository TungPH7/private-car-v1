import { renderToString } from 'react-dom/server';

import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChatFab } from '~/features/chat-chooser/components/chat-fab';
import { PageChatMessage } from '~/features/chat-chooser/components/page-chat-message';
import { closeChooser, openChooser } from '~/lib/chat/chooser';
import { act, renderWithProviders, screen } from '~/testing/render';

import messages from '../../../../messages/en.json';

// The floating contact button (USR-BOOK01.1 of PCAR-152): it opens and closes the app chooser of the page, whose script
// loads after the page (AC12, AC13), and is a link to the Contact page with no script (NFR16).

vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ href, locale }: { href: string; locale: string }) => `/${locale}${href}`,
}));

const fab = <ChatFab channels={{ whatsapp: '15555550100' }} message="Hello" wechatQr={null} />;
const button = () => screen.getByRole('button', { name: 'Chat with us' });

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  act(() => closeChooser());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('<ChatFab />', () => {
  it('NFR16 is a link to the Contact page in the HTML of the server', () => {
    const html = renderToString(
      <NextIntlClientProvider locale="en" messages={messages}>
        {fab}
      </NextIntlClientProvider>,
    );

    expect(html).toMatch(/^<a class="ld-chatfab" href="\/en\/contact" aria-label="Chat with us">/);
    expect(html).not.toContain('ld-chooser');
  });

  it('AC12 opens the chooser, says so, and AC13 closes it with the focus back on it', async () => {
    const { user } = renderWithProviders(fab);
    expect(button()).toHaveAttribute('aria-haspopup', 'dialog');
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    expect(button()).toHaveTextContent('Chat');

    await user.click(button());
    expect(await screen.findByRole('dialog', { name: 'Chat with us' })).toBeInTheDocument();
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    expect(button()).toHaveTextContent('Chat');

    await user.click(button());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    expect(button()).toHaveFocus();
  });

  it('AC14 hands the message of the page to the chooser', async () => {
    const { user } = renderWithProviders(
      <>
        <PageChatMessage message="Hello from Hue" />
        {fab}
      </>,
    );

    await user.click(button());

    expect(await screen.findByRole('link', { name: /WhatsApp/ })).toHaveAttribute(
      'href',
      'https://wa.me/15555550100?text=Hello%20from%20Hue',
    );
  });

  it('NFR1 loads the script of the chooser once the page has loaded, and forgets it when it leaves', () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    const whenIdle = vi.fn();
    vi.stubGlobal('requestIdleCallback', whenIdle);
    const { unmount } = renderWithProviders(fab);
    expect(whenIdle).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('load'));
    expect(whenIdle).toHaveBeenCalledOnce();

    unmount();
    window.dispatchEvent(new Event('load'));
    expect(whenIdle).toHaveBeenCalledOnce();
  });

  it('NFR16 leaves nothing to open once it has left the page', async () => {
    const assign = vi.fn();
    const { unmount } = renderWithProviders(fab);
    unmount();
    vi.stubGlobal('location', { assign });

    await openChooser({ location: 'header', opener: null, wechat: false }, '/en/contact');

    expect(assign).toHaveBeenCalledExactlyOnceWith('/en/contact');
  });
});
