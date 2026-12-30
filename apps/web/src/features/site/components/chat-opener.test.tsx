import { renderToString } from 'react-dom/server';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChatOpener } from '~/features/site/components/chat-opener';
import { type ChooserRequest, openChooser } from '~/lib/chat/chooser';
import { renderWithProviders, screen } from '~/testing/render';

import { NextIntlClientProvider } from 'next-intl';

// A button that opens the app chooser (AC12, AC15 of PCAR-152): a link to the Contact page in the HTML, so it leads
// somewhere with no script (NFR16), and a real button once the page hydrates.

vi.mock('~/lib/chat/chooser', () => ({ openChooser: vi.fn() }));
vi.mock('~/i18n/navigation', () => ({
  getPathname: ({ href, locale }: { href: string; locale: string }) => `/${locale}${href}`,
}));

const requestOf = (): ChooserRequest | undefined => vi.mocked(openChooser).mock.calls[0]?.[0];

beforeEach(() => {
  vi.mocked(openChooser).mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('<ChatOpener />', () => {
  it('NFR16 is a link to the Contact page of the language in the HTML of the server', () => {
    const html = renderToString(
      <NextIntlClientProvider locale="ko" messages={{}}>
        <ChatOpener location="header" className="ld-btn" ariaLabel="채팅 상담">
          Chat
        </ChatOpener>
      </NextIntlClientProvider>,
    );

    expect(html).toBe('<a class="ld-btn" href="/ko/contact" aria-label="채팅 상담">Chat</a>');
  });

  it('AC12 is a button that opens a dialog once the page hydrates', async () => {
    const { user } = renderWithProviders(
      <ChatOpener location="header" className="ld-btn" ariaLabel="Chat with us">
        Chat
      </ChatOpener>,
    );
    const button = screen.getByRole('button', { name: 'Chat with us' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('ld-btn');

    await user.click(button);

    expect(openChooser).toHaveBeenCalledExactlyOnceWith(
      { location: 'header', opener: button, wechat: false },
      '/en/contact',
    );
  });

  it('AC15 opens the chooser at WeChat for a button of WeChat', async () => {
    const { user } = renderWithProviders(
      <ChatOpener location="footer" className="ld-chat__btn" wechat>
        WeChat
      </ChatOpener>,
    );

    await user.click(screen.getByRole('button', { name: 'WeChat' }));

    expect(requestOf()).toMatchObject({ location: 'footer', wechat: true });
  });

  it('AC4 of PCAR-154 opens the chooser with the message of the button, such as the one of a car', async () => {
    const { user } = renderWithProviders(
      <ChatOpener location="cars_ask" className="ld-btn" message={'Hello\n• Car: 4-seat car'}>
        Ask for this car
      </ChatOpener>,
    );

    await user.click(screen.getByRole('button', { name: 'Ask for this car' }));

    expect(requestOf()).toMatchObject({
      location: 'cars_ask',
      message: 'Hello\n• Car: 4-seat car',
    });
  });

  it('AC13 gives the focus back to another button when the menu that holds it closes', async () => {
    const openMenu = document.createElement('button');
    const { user } = renderWithProviders(
      <ChatOpener location="mobile_menu" className="ld-btn" onBeforeOpen={() => openMenu}>
        Chat
      </ChatOpener>,
    );

    await user.click(screen.getByRole('button', { name: 'Chat' }));

    expect(requestOf()?.opener).toBe(openMenu);
  });
});
