import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

// The chat buttons of the end of a page (the call to action and the contact bar): the pages of the chat apps, answered
// here, the click that opens one, and the generate_lead events of the data layer.

/** The hosts of the chat apps of the contact channels (plan of PCAR-8, "Kênh liên hệ"). */
const CHAT_HOSTS = new Set(['wa.me', 'zalo.me', 'm.me', 'pf.kakao.com', 'line.me']);

/** Answers the pages of the chat apps here, so a click on a channel opens no page of theirs. */
export async function stubChats(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => CHAT_HOSTS.has(url.hostname),
    (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Chat</title>' }),
  );
}

/** Opens a page and waits for hydration, when the theme switch of the footer presses the choice saved. */
export async function openHydrated(page: Page, path: string, timeout = 5_000): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('contentinfo').locator('[aria-pressed="true"]')).toHaveCount(1, {
    timeout,
  });
}

/** The parameters of each generate_lead in the data layer, in order. */
export function leadsOf(page: Page): Promise<unknown[]> {
  return page.evaluate(() => {
    const dataLayer = (window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? [];
    return Array.from(dataLayer, (entry) => Array.from(entry))
      .filter(([command, name]) => command === 'event' && name === 'generate_lead')
      .map(([, , params]) => params);
  });
}

/** Records, for each click from now on, whether the web held the link back. */
export async function recordClicks(page: Page): Promise<void> {
  await page.evaluate(() => {
    const record = window as unknown as { clicksPrevented: boolean[] };
    record.clicksPrevented = [];
    window.addEventListener('click', (event) =>
      record.clicksPrevented.push(event.defaultPrevented),
    );
  });
}

export function clicksPreventedOf(page: Page): Promise<boolean[]> {
  return page.evaluate(() => (window as unknown as { clicksPrevented: boolean[] }).clicksPrevented);
}

/**
 * Clicks a link of a chat app and checks that its page opens in a new tab at once: the page of its `href`, or `opens`
 * for LINE, which opens another page on a computer (AC14 of PCAR-152).
 */
export async function clickChat(page: Page, link: Locator, opens?: string): Promise<void> {
  const url = opens ?? (await link.getAttribute('href')) ?? '';
  const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()]);
  // The browser writes some signs of the message in its own way, such as %27 for an apostrophe.
  expect(popup.url()).toBe(new URL(url).href);
  await popup.close();
}

/**
 * The buttons of the channels of a part of the page, in order: a link for each app, and a button for WeChat, which opens
 * the app chooser (AC15 of PCAR-152). Before the page hydrates, that one is a link too.
 */
export const channelButtonsOf = (part: Locator): Locator =>
  part.getByRole('link').or(part.getByRole('button'));

/** The app chooser that "Chat with us", the floating button and WeChat open (USR-BOOK01, AC12 of PCAR-152). */
export const chooserOf = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Chat with us', exact: true });

/** The link of an app in the chooser: its name, then its line, such as "WhatsApp Suggested for you". */
export const appInChooser = (page: Page, app: string): Locator =>
  chooserOf(page).getByRole('link', { name: new RegExp(`^${app}\\b`) });

/** The URLs of the tabs a context opens from now on, once each has loaded. */
export function openedTabs(context: BrowserContext): string[] {
  const urls: string[] = [];
  context.on('page', (tab) => {
    void tab.waitForLoadState('domcontentloaded').then(() => urls.push(tab.url()));
  });
  return urls;
}

/** The link of a tab, without its message. */
export const linkOf = (url: string) => url.split('?')[0];

/** The message written in advance in the link of a tab. */
export const messageOf = (url: string | undefined) =>
  url === undefined ? undefined : new URL(url).searchParams.get('text');
