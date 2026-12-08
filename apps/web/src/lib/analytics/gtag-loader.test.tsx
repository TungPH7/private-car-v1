import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The loader of the Google tag (AC36–AC38 of PCAR-8): the layout renders it only when the server has an ID, and it
// starts the Google tag of the page with them, which waits for the load event, then for the first click or tap of the
// visitor or 5 seconds.

const GTAG_SCRIPT = 'script[src^="https://www.googletagmanager.com/gtag/js"]';

beforeEach(() => {
  // Each test has a Google tag of its own: the one of the page starts once.
  vi.resetModules();
  vi.useFakeTimers();
});

afterEach(() => {
  // Unmount first: the cleanup of the effect stops the wait of the tag.
  cleanup();
  vi.useRealTimers();
  delete window.dataLayer;
  document.querySelectorAll(GTAG_SCRIPT).forEach((script) => script.remove());
});

/** A click or a tap of the visitor, on a page that has loaded (jsdom keeps `document.readyState` at "complete"). */
function tap() {
  document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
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

  it('AC38 starts the Google tag with GA4 and Google Ads at the first click or tap after the load event', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');

    render(<GtagLoader ga4MeasurementId="G-TEST000000" googleAdsId="AW-000000000" />);
    expect(document.querySelector(GTAG_SCRIPT)).toBeNull();
    tap();

    expect(document.querySelector(GTAG_SCRIPT)).toHaveAttribute(
      'src',
      'https://www.googletagmanager.com/gtag/js?id=G-TEST000000',
    );
    expect(configuredIds()).toEqual(['G-TEST000000', 'AW-000000000']);
  });

  it('AC38 starts the Google tag 5 seconds after the load event when the visitor does nothing', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');

    render(<GtagLoader ga4MeasurementId="G-TEST000000" />);
    vi.advanceTimersByTime(5000);

    expect(document.querySelector(GTAG_SCRIPT)).not.toBeNull();
  });

  it('starts with Google Ads alone when the server has no GA4 ID', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');

    render(<GtagLoader googleAdsId="AW-000000000" />);
    tap();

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
    vi.advanceTimersByTime(5000);

    expect(Array.from(window.dataLayer?.at(-1) as ArrayLike<unknown>)).toEqual([
      'event',
      'generate_lead',
      { lead_source: 'whatsapp', lead_location: 'header' },
    ]);
  });

  it('loads nothing when it leaves the page before the visitor clicks or the delay ends', async () => {
    const { GtagLoader } = await import('~/lib/analytics/gtag-loader');

    const { unmount } = render(<GtagLoader ga4MeasurementId="G-TEST000000" />);
    unmount();
    tap();
    vi.advanceTimersByTime(5000);

    expect(document.querySelector(GTAG_SCRIPT)).toBeNull();
    expect(window.dataLayer).toBeUndefined();
  });
});
