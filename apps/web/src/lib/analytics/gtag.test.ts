import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CONSENT_DENIED_REGIONS,
  createGoogleTag,
  type GoogleTag,
  googleTagIdsOf,
  GTAG_DELAY_AFTER_LOAD_MS,
  GTAG_SCRIPT_URL,
  GTAG_SCROLL_QUIET_MS,
} from '~/lib/analytics/gtag';

// The Google tag of GA4 and Google Ads (AC36–AC38, NFR21 of PCAR-8; "GA4 và Google Ads" of the Architecture Decisions
// of its plan): nothing of Google before the `load` event of the page, then gtag.js at the first click or tap after it,
// or 5 seconds after it, whichever comes first, as gtag.js run at once after `load` took the Total Blocking Time of the
// mobile page over the 300 ms of AC39. Never during a scroll: gtag.js run then made the scroll of AC40 stall. Consent
// Mode comes before any other command. An event sent before that waits for it; with no ID, nothing happens.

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

function fireLoad() {
  setReadyState('complete');
  window.dispatchEvent(new Event('load'));
}

/** A click or a tap of the visitor: a tap fires a click, and a scroll by touch does not. */
function tap() {
  document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

/** A step of a scroll of the page. */
function scroll() {
  window.dispatchEvent(new Event('scroll'));
}

/** Starts the tag on a page that has loaded, and taps, so the tag boots at once. */
function startNow(tag: GoogleTag, ids: readonly string[]) {
  tag.start(ids);
  tap();
}

const cancels: (() => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  // A test may leave a start waiting for the load event or an interaction: stop it, so it never boots in the next one.
  for (const cancel of cancels.splice(0)) cancel();
  vi.useRealTimers();
  setReadyState('complete');
  delete window.dataLayer;
  for (const script of gtagScripts()) script.remove();
});

/** Starts the tag, and cancels its wait after the test. */
function start(tag: GoogleTag, ids: readonly string[]) {
  cancels.push(tag.start(ids));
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

  it('AC38 does nothing of Google before the load event of the page, whatever the visitor does', () => {
    setReadyState('loading');
    const tag = createGoogleTag();

    start(tag, [GA4_ID]);
    tap();
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS * 2);

    expect(window.dataLayer).toBeUndefined();
    expect(gtagScripts()).toHaveLength(0);
  });

  it('AC38 after the load event, still waits for an interaction or the delay', () => {
    setReadyState('loading');
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);

    fireLoad();
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS - 1);

    expect(window.dataLayer).toBeUndefined();
    expect(gtagScripts()).toHaveLength(0);
  });

  it('AC38 loads gtag.js 5 seconds after the load event when the visitor does nothing', () => {
    setReadyState('loading');
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);

    fireLoad();
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS);

    expect(GTAG_DELAY_AFTER_LOAD_MS).toBe(5000);
    expect(gtagScripts()).toHaveLength(1);
  });

  it('AC38 loads gtag.js at the first click or tap after the load event', () => {
    setReadyState('loading');
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);

    fireLoad();
    tap();

    expect(gtagScripts()).toHaveLength(1);
  });

  it.each([
    ['a scroll', () => scroll()],
    [
      'a turn of the wheel',
      () => document.body.dispatchEvent(new Event('wheel', { bubbles: true })),
    ],
    [
      'a touch that starts a scroll',
      () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })),
    ],
    ['a key', () => document.body.dispatchEvent(new Event('keydown', { bubbles: true }))],
  ])(
    'AC40 does not load gtag.js at %s, which may be a scroll that it would make stall',
    (_name, act) => {
      const tag = createGoogleTag();
      start(tag, [GA4_ID]);

      act();

      expect(gtagScripts()).toHaveLength(0);
    },
  );

  it('AC40 when the delay ends during a scroll, waits until the page has not scrolled for a moment', () => {
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);

    // A scroll from 100 ms before the end of the delay to 400 ms after it, a step every 50 ms.
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS - 100);
    for (let step = 0; step < 10; step += 1) {
      scroll();
      vi.advanceTimersByTime(50);
    }
    expect(gtagScripts()).toHaveLength(0);
    vi.advanceTimersByTime(GTAG_SCROLL_QUIET_MS);

    expect(gtagScripts()).toHaveLength(1);
  });

  it('a scroll that ended before the delay does not hold it back', () => {
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);

    scroll();
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS);

    expect(gtagScripts()).toHaveLength(1);
  });

  it('a click during a scroll loads gtag.js at once: the visitor has stopped to choose a channel', () => {
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);

    scroll();
    tap();

    expect(gtagScripts()).toHaveLength(1);
  });

  it('on a page that has loaded already, waits for an interaction or the delay from the start', () => {
    const tag = createGoogleTag();

    start(tag, [GA4_ID]);
    expect(gtagScripts()).toHaveLength(0);
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS);

    expect(gtagScripts()).toHaveLength(1);
  });

  it('boots once: a later interaction or the delay adds no command or script', () => {
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);
    tap();
    const before = commands().length;

    tap();
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS);

    expect(commands()).toHaveLength(before);
    expect(gtagScripts()).toHaveLength(1);
  });

  it('NFR21 sets consent to denied in the EEA, the UK and Switzerland, and granted elsewhere, before any other command', () => {
    const tag = createGoogleTag();

    startNow(tag, [GA4_ID, ADS_ID]);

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

    startNow(tag, [GA4_ID, ADS_ID]);

    const [, , js, ga4Config, adsConfig, ...rest] = commands();
    expect(js?.[0]).toBe('js');
    expect(js?.[1]).toBeInstanceOf(Date);
    expect(ga4Config).toEqual(['config', GA4_ID]);
    expect(adsConfig).toEqual(['config', ADS_ID]);
    expect(rest).toEqual([]);
  });

  it('pushes each command as an arguments object, the one form gtag.js reads', () => {
    const tag = createGoogleTag();

    startNow(tag, [GA4_ID]);

    for (const entry of window.dataLayer ?? []) {
      expect(Object.prototype.toString.call(entry)).toBe('[object Arguments]');
    }
  });

  it('keeps the data layer that is on the page already', () => {
    const earlier = { event: 'earlier' };
    window.dataLayer = [earlier];
    const tag = createGoogleTag();

    startNow(tag, [GA4_ID]);

    expect(window.dataLayer[0]).toBe(earlier);
    expect(commands()[1]?.[0]).toBe('consent');
  });

  it('loads gtag.js once, async, from Google Tag Manager with the first ID', () => {
    const tag = createGoogleTag();

    startNow(tag, [GA4_ID, ADS_ID]);

    const [script] = gtagScripts();
    expect(gtagScripts()).toHaveLength(1);
    expect(script?.src).toBe(`${GTAG_SCRIPT_URL}?id=${GA4_ID}`);
    expect(script?.async).toBe(true);
  });

  it('starts once: a second start, as when React mounts the loader again, adds no command or script', () => {
    const tag = createGoogleTag();
    startNow(tag, [GA4_ID]);
    const before = commands().length;

    startNow(tag, [GA4_ID]);

    expect(commands()).toHaveLength(before);
    expect(gtagScripts()).toHaveLength(1);
  });

  it('a start that is cancelled before the interaction loads nothing, and a new start still does', () => {
    const tag = createGoogleTag();

    const cancel = tag.start([GA4_ID]);
    cancel();
    tap();
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS);
    expect(gtagScripts()).toHaveLength(0);
    expect(window.dataLayer).toBeUndefined();

    startNow(tag, [GA4_ID]);
    expect(gtagScripts()).toHaveLength(1);
  });

  it('a start that is cancelled while the delay waits for a scroll to stop loads nothing', () => {
    const tag = createGoogleTag();

    const cancel = tag.start([GA4_ID]);
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS - 1);
    scroll();
    vi.advanceTimersByTime(1);
    cancel();
    vi.advanceTimersByTime(GTAG_SCROLL_QUIET_MS * 2);
    expect(gtagScripts()).toHaveLength(0);

    startNow(tag, [GA4_ID]);
    expect(gtagScripts()).toHaveLength(1);
  });

  it('a start that is cancelled before the load event stops waiting for it', () => {
    setReadyState('loading');
    const tag = createGoogleTag();

    const cancel = tag.start([GA4_ID]);
    cancel();
    fireLoad();
    tap();
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS);

    expect(gtagScripts()).toHaveLength(0);
  });

  it('does nothing with no ID', () => {
    const tag = createGoogleTag();

    startNow(tag, []);
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS);
    tag.event('generate_lead', { lead_source: 'zalo', lead_location: 'footer' });

    expect(window.dataLayer).toBeUndefined();
    expect(gtagScripts()).toHaveLength(0);
  });

  it('AC36 holds an event sent before gtag.js loads, and sends it once the tag is configured', () => {
    setReadyState('loading');
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);

    tag.event('generate_lead', { lead_source: 'line', lead_location: 'mobile_menu' });
    expect(window.dataLayer).toBeUndefined();
    fireLoad();
    vi.advanceTimersByTime(GTAG_DELAY_AFTER_LOAD_MS);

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

  it('AC36 a tap on a contact channel is the interaction that loads gtag.js, and its event follows the config', () => {
    const tag = createGoogleTag();
    start(tag, [GA4_ID]);

    // The tap comes first, then the click of the same tap sends the event.
    tap();
    tag.event('generate_lead', { lead_source: 'whatsapp', lead_location: 'header' });

    expect(gtagScripts()).toHaveLength(1);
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
    startNow(tag, [GA4_ID]);

    tag.event('generate_lead', { lead_source: 'phone', lead_location: 'footer' });

    expect(commands().at(-1)).toEqual([
      'event',
      'generate_lead',
      { lead_source: 'phone', lead_location: 'footer' },
    ]);
  });
});
