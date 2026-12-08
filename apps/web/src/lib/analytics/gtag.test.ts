import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CONSENT_DENIED_REGIONS,
  createGoogleTag,
  googleTagIdsOf,
  GTAG_SCRIPT_URL,
} from '~/lib/analytics/gtag';

// The Google tag of GA4 and Google Ads (AC36–AC38, NFR21 of PCAR-8; "GA4 và Google Ads" of the Architecture Decisions
// of its plan): nothing of Google before the `load` event of the page and an idle moment of the browser, then Consent
// Mode before any other command, then gtag.js. An event sent before that waits for it; with no ID, nothing happens.

const GA4_ID = 'G-TEST000000';
const ADS_ID = 'AW-000000000';

/** The commands in the data layer, each as the array of its arguments. */
function commands(): unknown[][] {
  return (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
}

function gtagScripts(): HTMLScriptElement[] {
  return [...document.querySelectorAll<HTMLScriptElement>(`script[src^="${GTAG_SCRIPT_URL}"]`)];
}

/** Sets `document.readyState`, which jsdom keeps at "complete". */
function setReadyState(state: DocumentReadyState) {
  Object.defineProperty(document, 'readyState', { value: state, configurable: true });
}

let idleCallbacks: IdleRequestCallback[];

beforeEach(() => {
  idleCallbacks = [];
  vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback) => {
    idleCallbacks.push(callback);
    return idleCallbacks.length;
  });
  vi.stubGlobal('cancelIdleCallback', (handle: number) => {
    idleCallbacks.splice(handle - 1, 1, () => undefined);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setReadyState('complete');
  delete window.dataLayer;
  for (const script of gtagScripts()) script.remove();
});

/** Runs what waits for an idle moment of the browser. */
function runIdleCallbacks() {
  for (const callback of idleCallbacks.splice(0)) {
    callback({ didTimeout: false, timeRemaining: () => 50 });
  }
}

describe('googleTagIdsOf', () => {
  it('lists the GA4 ID first, then the Google Ads ID', () => {
    expect(googleTagIdsOf({ ga4MeasurementId: GA4_ID, googleAdsId: ADS_ID })).toEqual([
      GA4_ID,
      ADS_ID,
    ]);
  });

  it('leaves out an ID the server does not have', () => {
    expect(googleTagIdsOf({ googleAdsId: ADS_ID })).toEqual([ADS_ID]);
    expect(googleTagIdsOf({ ga4MeasurementId: GA4_ID })).toEqual([GA4_ID]);
  });

  it('is empty with no ID, as on Development and in the tests (AC37)', () => {
    expect(googleTagIdsOf({})).toEqual([]);
  });
});

describe('CONSENT_DENIED_REGIONS', () => {
  it('holds the 27 countries of the EU, Iceland, Liechtenstein, Norway, the UK and Switzerland (NFR21)', () => {
    const european = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU'];
    const union = [...european, 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK'];
    const eea = [...union, 'SI', 'ES', 'SE', 'IS', 'LI', 'NO'];

    expect([...CONSENT_DENIED_REGIONS].sort()).toEqual([...eea, 'GB', 'CH'].sort());
  });
});

describe('createGoogleTag', () => {
  it('AC37 drops an event when the tag never starts: no data layer, no script', () => {
    const tag = createGoogleTag();

    tag.event('generate_lead', { lead_source: 'whatsapp', lead_location: 'header' });

    expect(window.dataLayer).toBeUndefined();
    expect(gtagScripts()).toHaveLength(0);
  });

  it('AC38 does nothing of Google before the load event of the page', () => {
    setReadyState('loading');
    const tag = createGoogleTag();

    const cancel = tag.start([GA4_ID]);
    runIdleCallbacks();

    expect(window.dataLayer).toBeUndefined();
    expect(gtagScripts()).toHaveLength(0);
    // The tag still waits for the load event, which this test never fires.
    cancel();
  });

  it('AC38 waits for the browser to be idle after the load event, then loads gtag.js', () => {
    setReadyState('loading');
    const tag = createGoogleTag();
    tag.start([GA4_ID]);

    setReadyState('complete');
    window.dispatchEvent(new Event('load'));
    expect(gtagScripts()).toHaveLength(0);
    runIdleCallbacks();

    expect(gtagScripts()).toHaveLength(1);
  });

  it('AC38 on a page that has loaded already, still waits for the browser to be idle', () => {
    const tag = createGoogleTag();

    tag.start([GA4_ID]);
    expect(gtagScripts()).toHaveLength(0);
    runIdleCallbacks();

    expect(gtagScripts()).toHaveLength(1);
  });

  it('waits on a timer where the browser has no requestIdleCallback, as Safari', () => {
    vi.unstubAllGlobals();
    vi.stubGlobal('requestIdleCallback', undefined);
    vi.useFakeTimers();
    const tag = createGoogleTag();

    tag.start([GA4_ID]);
    expect(gtagScripts()).toHaveLength(0);
    vi.runAllTimers();

    expect(gtagScripts()).toHaveLength(1);
  });

  it('NFR21 sets consent to denied in the EEA, the UK and Switzerland, and granted elsewhere, before any other command', () => {
    const tag = createGoogleTag();

    tag.start([GA4_ID, ADS_ID]);
    runIdleCallbacks();

    const [deniedDefault, grantedDefault] = commands();
    expect(deniedDefault).toEqual([
      'consent',
      'default',
      {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied',
        region: [...CONSENT_DENIED_REGIONS],
      },
    ]);
    expect(grantedDefault).toEqual([
      'consent',
      'default',
      {
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
        analytics_storage: 'granted',
      },
    ]);
  });

  it('configures GA4 and Google Ads after the consent defaults', () => {
    const tag = createGoogleTag();

    tag.start([GA4_ID, ADS_ID]);
    runIdleCallbacks();

    const [, , js, ga4Config, adsConfig, ...rest] = commands();
    expect(js?.[0]).toBe('js');
    expect(js?.[1]).toBeInstanceOf(Date);
    expect(ga4Config).toEqual(['config', GA4_ID]);
    expect(adsConfig).toEqual(['config', ADS_ID]);
    expect(rest).toEqual([]);
  });

  it('pushes each command as an arguments object, the one form gtag.js reads', () => {
    const tag = createGoogleTag();

    tag.start([GA4_ID]);
    runIdleCallbacks();

    for (const entry of window.dataLayer ?? []) {
      expect(Object.prototype.toString.call(entry)).toBe('[object Arguments]');
    }
  });

  it('keeps the data layer that is on the page already', () => {
    const earlier = { event: 'earlier' };
    window.dataLayer = [earlier];
    const tag = createGoogleTag();

    tag.start([GA4_ID]);
    runIdleCallbacks();

    expect(window.dataLayer[0]).toBe(earlier);
    expect(commands()[1]?.[0]).toBe('consent');
  });

  it('loads gtag.js once, async, from Google Tag Manager with the first ID', () => {
    const tag = createGoogleTag();

    tag.start([GA4_ID, ADS_ID]);
    runIdleCallbacks();

    const [script] = gtagScripts();
    expect(gtagScripts()).toHaveLength(1);
    expect(script?.src).toBe(`${GTAG_SCRIPT_URL}?id=${GA4_ID}`);
    expect(script?.async).toBe(true);
  });

  it('starts once: a second start, as when React mounts the loader again, adds no command or script', () => {
    const tag = createGoogleTag();
    tag.start([GA4_ID]);
    runIdleCallbacks();
    const before = commands().length;

    tag.start([GA4_ID]);
    runIdleCallbacks();

    expect(commands()).toHaveLength(before);
    expect(gtagScripts()).toHaveLength(1);
  });

  it('a start that is cancelled before the browser is idle loads nothing, and a new start still does', () => {
    const tag = createGoogleTag();

    const cancel = tag.start([GA4_ID]);
    cancel();
    runIdleCallbacks();
    expect(gtagScripts()).toHaveLength(0);

    tag.start([GA4_ID]);
    runIdleCallbacks();
    expect(gtagScripts()).toHaveLength(1);
  });

  it('a start that is cancelled before the load event stops waiting for it', () => {
    setReadyState('loading');
    const tag = createGoogleTag();

    const cancel = tag.start([GA4_ID]);
    cancel();
    setReadyState('complete');
    window.dispatchEvent(new Event('load'));
    runIdleCallbacks();

    expect(gtagScripts()).toHaveLength(0);
  });

  it('does nothing with no ID', () => {
    const tag = createGoogleTag();

    tag.start([]);
    runIdleCallbacks();
    tag.event('generate_lead', { lead_source: 'zalo', lead_location: 'footer' });

    expect(window.dataLayer).toBeUndefined();
    expect(gtagScripts()).toHaveLength(0);
  });

  it('AC36 holds an event sent before gtag.js loads, and sends it once the tag is configured', () => {
    setReadyState('loading');
    const tag = createGoogleTag();
    tag.start([GA4_ID]);

    tag.event('generate_lead', { lead_source: 'line', lead_location: 'mobile_menu' });
    expect(window.dataLayer).toBeUndefined();
    setReadyState('complete');
    window.dispatchEvent(new Event('load'));
    runIdleCallbacks();

    expect(commands().at(-1)).toEqual([
      'event',
      'generate_lead',
      { lead_source: 'line', lead_location: 'mobile_menu' },
    ]);
    expect(commands().map(([command]) => command)).toEqual([
      'consent',
      'consent',
      'js',
      'config',
      'event',
    ]);
  });

  it('AC36 sends an event straight to the data layer once the tag has started', () => {
    const tag = createGoogleTag();
    tag.start([GA4_ID]);
    runIdleCallbacks();

    tag.event('generate_lead', { lead_source: 'phone', lead_location: 'footer' });

    expect(commands().at(-1)).toEqual([
      'event',
      'generate_lead',
      { lead_source: 'phone', lead_location: 'footer' },
    ]);
  });
});
