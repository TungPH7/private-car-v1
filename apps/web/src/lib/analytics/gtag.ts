/**
 * The Google tag (gtag.js) of GA4 and Google Ads, on the client (AC36–AC38, NFR20, NFR21 of PCAR-8; "GA4 và Google Ads"
 * of the Architecture Decisions of its plan):
 *
 * - nothing of Google before the `load` event of the page and an idle moment of the browser after it, so no request to
 *   Google comes before `load` and gtag.js does not run while the page renders (AC38);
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
   * Starts the tag with these IDs once the page has loaded and the browser is idle. Returns a function that stops the
   * wait, for the cleanup of an effect; once the tag has started, it stays started, and starting it again does nothing.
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

/** Runs `callback` once the page has loaded and the browser is idle; returns a function that cancels it. */
function afterLoadAndIdle(callback: () => void): () => void {
  let cancelIdle = () => {};
  const whenIdle = () => {
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(callback);
      cancelIdle = () => window.cancelIdleCallback(handle);
    } else {
      // Safari has no requestIdleCallback: the next task after `load` is the closest it has.
      const handle = window.setTimeout(callback, 1);
      cancelIdle = () => window.clearTimeout(handle);
    }
  };

  if (document.readyState === 'complete') {
    whenIdle();
    return () => cancelIdle();
  }
  window.addEventListener('load', whenIdle, { once: true });
  return () => {
    window.removeEventListener('load', whenIdle);
    cancelIdle();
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
      return afterLoadAndIdle(() => boot(ids));
    },
    event(name, params) {
      if (state.phase === 'started') state.gtag('event', name, params);
      else if (state.phase === 'waiting') state.held.push({ name, params });
    },
  };
}

/** The Google tag of the page: `GtagLoader` starts it, and `trackLead()` sends its events. */
export const googleTag: GoogleTag = createGoogleTag();
