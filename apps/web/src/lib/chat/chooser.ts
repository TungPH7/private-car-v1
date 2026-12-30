import { useSyncExternalStore } from 'react';

import { flushSync } from 'react-dom';

import { type LeadLocation, trackLead } from '~/lib/analytics/lead';

/**
 * The state of the app chooser (USR-BOOK01 of PCAR-152), one for the page. It is outside React and outside the features
 * because the buttons that open the chooser are in several of them: the floating button, "Chat with us" of the header
 * and the mobile menu, and every button of WeChat. The chooser itself loads on demand, from the floating button.
 */

export interface ChooserRequest {
  /** Where the button is: the lead_location of the contacts made in the chooser (AC17). */
  readonly location: LeadLocation;
  /** What takes the focus back when the chooser closes (AC13). */
  readonly opener: HTMLElement | null;
  /** Opens at the section of WeChat (AC15). */
  readonly wechat: boolean;
  /** The message of the button itself, such as the one of a car (AC4 of PCAR-154), in place of the one of the page. */
  readonly message?: string | undefined;
}

interface ChooserState {
  /** The button that opened the chooser, or `null` while it is closed. */
  readonly request: ChooserRequest | null;
  /** The message of the page of a route or a tour, in place of the one of the site (AC14). */
  readonly pageMessage: string | undefined;
}

type SheetLoader = () => Promise<unknown>;

const CLOSED: ChooserState = { request: null, pageMessage: undefined };

/** No floating button on the page, so nothing to open: the guest goes to the Contact page. */
const noSheet: SheetLoader = () => Promise.reject(new Error('The page has no app chooser.'));

let state = CLOSED;
let loadSheet = noSheet;
const listeners = new Set<() => void>();

function update(change: Partial<ChooserState>) {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The floating button, which hosts the chooser, gives the way to load it, and takes it back when it leaves. */
export function setSheetLoader(loader: SheetLoader): () => void {
  loadSheet = loader;
  return () => {
    loadSheet = noSheet;
  };
}

/**
 * Opens the chooser once its script is there. Opening at WeChat shows the ID and the code, which is the contact, so it
 * sends the lead; opening alone sends none (AC17). When the script does not load, the guest goes to the Contact page,
 * as with no script at all (NFR16).
 */
export async function openChooser(request: ChooserRequest, contactHref: string): Promise<void> {
  try {
    await loadSheet();
  } catch {
    window.location.assign(contactHref);
    return;
  }
  update({ request });
  if (request.wechat) trackLead('wechat', request.location);
}

/**
 * Closes the chooser and gives the focus back to the button that opened it (AC13), without scrolling: on a computer the
 * page is free to scroll while the chooser is open. The chooser leaves the page first, as a button behind the sheet
 * takes no focus.
 */
export function closeChooser({ returnFocus = true }: { returnFocus?: boolean } = {}): void {
  const { request } = state;
  if (request === null) return;
  flushSync(() => update({ request: null }));
  if (returnFocus) request.opener?.focus({ preventScroll: true });
}

/** The message of the page of a route or a tour; `undefined` when the page leaves. */
export function setPageMessage(pageMessage: string | undefined): void {
  update({ pageMessage });
}

export function useChooserRequest(): ChooserRequest | null {
  return useSyncExternalStore(
    subscribe,
    () => state.request,
    () => null,
  );
}

export function usePageMessage(): string | undefined {
  return useSyncExternalStore(
    subscribe,
    () => state.pageMessage,
    () => undefined,
  );
}
