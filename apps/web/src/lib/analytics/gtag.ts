/**
 * The Google tag (gtag.js) of GA4 and Google Ads, on the client (AC36–AC38, NFR20, NFR21 of PCAR-8; "GA4 và Google Ads"
 * of the Architecture Decisions of its plan):
 *
 * - nothing of Google before the `load` event of the page (AC38); then nothing until the first click or tap of the visitor
 *   after it, or 5 seconds after it, whichever comes first, as gtag.js run at once after `load` took the Total Blocking
 *   Time of the mobile page over the 300 ms of AC39. Never during a scroll: gtag.js run then made the scroll of AC40
 *   stall, so a scroll, a key or a touch does not start it, and the delay waits for the page to stop scrolling;
 * - then Consent Mode v2 before any other command: denied in the EEA, the UK and Switzerland, granted elsewhere, as the
 *   web has no consent banner (NFR21); then the config of each ID; then gtag.js itself;
 * - an event sent before that waits, and goes into the data layer after the config, so a click on a contact channel
 *   before gtag.js loads is still counted (AC36). gtag.js sends its hits with `sendBeacon` or a `keepalive` fetch, which
 *   outlive the page.
 *
 * With no ID the tag never starts, so the web loads no script of Google and sends no event (AC37). The server checks the
 * format of the IDs and hands them to `GtagLoader` (src/config/env/server.ts): this file reads no env, and no client
 * chunk may hold Zod (AC39, NFR4).
 */

declare global {
  interface Window {
    /** The command queue gtag.js reads, and reads on as more commands come. */
    dataLayer?: unknown[];
  }
}

/** Where gtag.js loads from; the CSP of the web lets it run (src/config/security-headers.ts). */
export const GTAG_SCRIPT_URL = 'https://www.googletagmanager.com/gtag/js';

/** How long after the `load` event gtag.js loads when the visitor does not click before. */
export const GTAG_DELAY_AFTER_LOAD_MS = 5000;

/** How long the page must not have scrolled for the delay to load gtag.js: a scroll goes on within this. */
export const GTAG_SCROLL_QUIET_MS = 200;

/**
 * The listeners of the wait, on the window in the capture phase, so an element that stops the event still counts, and
 * passive, so no scroll waits for them. A click is the one interaction that starts the tag: a tap fires one and a scroll
 * by touch does not, and a click on a contact channel starts the tag before its `generate_lead` (AC36).
 */
const LISTENER = { capture: true, passive: true } as const;

/**
 * The countries where consent defaults to denied, as ISO 3166-1 codes: the 27 of the EU and Iceland, Liechtenstein and
 * Norway (the EEA), the United Kingdom and Switzerland (NFR21).
 */
export const CONSENT_DENIED_REGIONS = [
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  'IS',
  'LI',
  'NO',
  'GB',
  'CH',
] as const;

/** The consent types of Consent Mode v2 that NFR21 sets. */
const CONSENT_TYPES = ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'];

type ConsentState = 'denied' | 'granted';

function consentOf(state: ConsentState): Record<string, ConsentState> {
  return Object.fromEntries(CONSENT_TYPES.map((type) => [type, state]));
}

/** The parameters of an event: short codes only, never personal data (NFR20). */
export type GoogleTagEventParams = Readonly<Record<string, string>>;

type GtagCommand =
  | [command: 'consent', action: 'default', params: Record<string, unknown>]
  | [command: 'js', date: Date]
  | [command: 'config', id: string]
  | [command: 'event', name: string, params: GoogleTagEventParams];

export interface GoogleTagIds {
  readonly ga4MeasurementId?: string | undefined;
  readonly googleAdsId?: string | undefined;
}

/** The IDs the server has, GA4 first: gtag.js loads with the first one, and the other is configured after it. */
export function googleTagIdsOf({ ga4MeasurementId, googleAdsId }: GoogleTagIds): string[] {
  return [ga4MeasurementId, googleAdsId].filter((id): id is string => id !== undefined);
}

export interface GoogleTag {
  /**
   * Starts the tag with these IDs at the first click after the page has loaded, or 5 seconds after it. Returns a
   * function that stops the wait, for the cleanup of an effect; once the tag has started, it stays started, and starting
   * it again does nothing.
   */
  start(ids: readonly string[]): () => void;
  /** Sends an event: dropped while no start has come, held until the tag starts, then pushed to the data layer. */
  event(name: string, params: GoogleTagEventParams): void;
}

interface HeldEvent {
  readonly name: string;
  readonly params: GoogleTagEventParams;
}

type TagState =
  | { readonly phase: 'off' }
  | { readonly phase: 'waiting'; readonly held: HeldEvent[] }
  | { readonly phase: 'started'; readonly gtag: (...command: GtagCommand) => void };

/** The `gtag()` of Google's snippet, on this data layer. */
function gtagOn(dataLayer: unknown[]): (...command: GtagCommand) => void {
  // gtag.js reads a command only when it is an `arguments` object; an array is taken for an object of the data layer.
  return function gtag(..._command: GtagCommand) {
    // eslint-disable-next-line prefer-rest-params -- reason: gtag.js reads only an arguments object, as in the snippet of Google
    dataLayer.push(arguments);
  };
}

/**
 * Runs `callback` once the page has loaded, at the first click after that, or when the delay ends and the page has not
 * scrolled for a moment, whichever comes first; a click before `load` does not count. Returns a function that cancels it.
 */
function afterLoadAtClickOrDelay(callback: () => void): () => void {
  let stopWaiting = () => {};

  const waitForClickOrDelay = () => {
    let lastScrollAt = Number.NEGATIVE_INFINITY;
    let timer = 0;
    const run = () => {
      stopWaiting();
      callback();
    };
    const onScroll = () => {
      lastScrollAt = Date.now();
    };
    const runWhenNotScrolling = () => {
      const scrollGoesOnFor = lastScrollAt + GTAG_SCROLL_QUIET_MS - Date.now();
      if (scrollGoesOnFor > 0) timer = window.setTimeout(runWhenNotScrolling, scrollGoesOnFor);
      else run();
    };

    timer = window.setTimeout(runWhenNotScrolling, GTAG_DELAY_AFTER_LOAD_MS);
    window.addEventListener('click', run, LISTENER);
    window.addEventListener('scroll', onScroll, LISTENER);
    stopWaiting = () => {
      window.clearTimeout(timer);
      window.removeEventListener('click', run, LISTENER);
      window.removeEventListener('scroll', onScroll, LISTENER);
    };
  };

  if (document.readyState === 'complete') {
    waitForClickOrDelay();
    return () => stopWaiting();
  }
  window.addEventListener('load', waitForClickOrDelay, { once: true });
  return () => {
    window.removeEventListener('load', waitForClickOrDelay);
    stopWaiting();
  };
}

/** A Google tag of its own, for a test; the web uses `googleTag`. */
export function createGoogleTag(): GoogleTag {
  let state: TagState = { phase: 'off' };

  function boot(ids: readonly string[]) {
    if (state.phase !== 'waiting') return;
    const dataLayer = (window.dataLayer ??= []);
    const gtag = gtagOn(dataLayer);
    // Consent first (NFR21): the region default applies there, the other one everywhere else.
    gtag('consent', 'default', { ...consentOf('denied'), region: [...CONSENT_DENIED_REGIONS] });
    gtag('consent', 'default', consentOf('granted'));
    gtag('js', new Date());
    for (const id of ids) gtag('config', id);
    for (const { name, params } of state.held) gtag('event', name, params);
    state = { phase: 'started', gtag };

    const [firstId] = ids;
    const script = document.createElement('script');
    script.async = true;
    script.src = `${GTAG_SCRIPT_URL}?id=${encodeURIComponent(firstId ?? '')}`;
    document.head.appendChild(script);
  }

  return {
    start(ids) {
      if (ids.length === 0 || state.phase === 'started') return () => {};
      if (state.phase === 'off') state = { phase: 'waiting', held: [] };
      return afterLoadAtClickOrDelay(() => boot(ids));
    },
    event(name, params) {
      if (state.phase === 'started') state.gtag('event', name, params);
      else if (state.phase === 'waiting') state.held.push({ name, params });
    },
  };
}

/** The Google tag of the page: `GtagLoader` starts it, and `trackLead()` sends its events. */
export const googleTag: GoogleTag = createGoogleTag();
