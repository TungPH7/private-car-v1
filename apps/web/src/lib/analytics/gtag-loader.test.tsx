import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The loader of the Google tag (AC36–AC38 of PCAR-8): the layout renders it only when the server has an ID, and it
// starts the Google tag of the page with them, which waits for the load event and an idle moment of the browser.

const GTAG_SCRIPT = 'script[src^="https://www.googletagmanager.com/gtag/js"]';

let idleCallbacks: IdleRequestCallback[];

beforeEach(() => {
  // Each test has a Google tag of its own: the one of the page starts once.
  vi.resetModules();
  idleCallbacks = [];
  vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback) =>
    idleCallbacks.push(callback),
  );
  vi.stubGlobal('cancelIdleCallback', (handle: number) => {
    idleCallbacks.splice(handle - 1, 1, () => undefined);
  });
});

afterEach(() => {
  // Unmount while the idle callbacks are still stubbed: the cleanup of the effect cancels its wait.
  cleanup();
  vi.unstubAllGlobals();
  delete window.dataLayer;
  document.querySelectorAll(GTAG_SCRIPT).forEach((script) => script.remove());
});

function runIdleCallbacks() {
  for (const callback of idleCallbacks.splice(0)) {
    callback({ didTimeout: false, timeRemaining: () => 50 });
  }
}

/** The config commands of the data layer, in order. */
function configuredIds(): unknown[] {
  return (window.dataLayer ?? [])
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter(([command]) => command === 'config')
    .map(([, id]) => id);
}

describe('<GtagLoader />', () => {
  it('renders nothing on the page', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');

    const { container } = render(<GtagLoader ga4MeasurementId="G-TEST000000" />);

    expect(container).toBeEmptyDOMElement();
  });

  it('AC38 starts the Google tag with GA4 and Google Ads once the browser is idle after the load event', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');

    render(<GtagLoader ga4MeasurementId="G-TEST000000" googleAdsId="AW-000000000" />);
    expect(document.querySelector(GTAG_SCRIPT)).toBeNull();
    runIdleCallbacks();

    expect(document.querySelector(GTAG_SCRIPT)).toHaveAttribute(
      'src',
      'https://www.googletagmanager.com/gtag/js?id=G-TEST000000',
    );
    expect(configuredIds()).toEqual(['G-TEST000000', 'AW-000000000']);
  });

  it('starts with Google Ads alone when the server has no GA4 ID', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');

    render(<GtagLoader googleAdsId="AW-000000000" />);
    runIdleCallbacks();

    expect(document.querySelector(GTAG_SCRIPT)).toHaveAttribute(
      'src',
      'https://www.googletagmanager.com/gtag/js?id=AW-000000000',
    );
  });

  it('AC36 sends the generate_lead of a click made before the tag started, once it starts', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');
    const { trackLead } = await import('~/lib/analytics/lead');

    render(<GtagLoader ga4MeasurementId="G-TEST000000" />);
    trackLead('whatsapp', 'header');
    runIdleCallbacks();

    expect(Array.from(window.dataLayer?.at(-1) as ArrayLike<unknown>)).toEqual([
      'event',
      'generate_lead',
      { lead_source: 'whatsapp', lead_location: 'header' },
    ]);
  });

  it('loads nothing when it leaves the page before the browser is idle', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');

    const { unmount } = render(<GtagLoader ga4MeasurementId="G-TEST000000" />);
    unmount();
    runIdleCallbacks();

    expect(document.querySelector(GTAG_SCRIPT)).toBeNull();
    expect(window.dataLayer).toBeUndefined();
  });
});
