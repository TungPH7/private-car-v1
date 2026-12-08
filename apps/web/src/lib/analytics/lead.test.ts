import { afterEach, describe, expect, it, vi } from 'vitest';

import { createGoogleTag, type GoogleTag } from '~/lib/analytics/gtag';
import { LEAD_EVENT, trackLead } from '~/lib/analytics/lead';

// The event of a contact (AC36, NFR20 of PCAR-8): `generate_lead` with the channel and the place of the click, and
// nothing else, so no personal data reaches Google.

/** A Google tag that has started, as on a page with IDs once gtag.js has loaded. */
function startedTag(): GoogleTag {
  vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback) => {
    callback({ didTimeout: false, timeRemaining: () => 50 });
    return 1;
  });
  const tag = createGoogleTag();
  tag.start(['G-TEST000000']);
  return tag;
}

function lastCommand(): unknown[] | undefined {
  const last = window.dataLayer?.at(-1);
  return last === undefined ? undefined : Array.from(last as ArrayLike<unknown>);
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete window.dataLayer;
  document.querySelectorAll('script').forEach((script) => script.remove());
});

describe('trackLead', () => {
  it('is the generate_lead event of GA4', () => {
    expect(LEAD_EVENT).toBe('generate_lead');
  });

  it('AC36 sends generate_lead with the channel as lead_source and the place of the click as lead_location', () => {
    const tag = startedTag();

    trackLead('whatsapp', 'header', tag);

    expect(lastCommand()).toEqual([
      'event',
      'generate_lead',
      { lead_source: 'whatsapp', lead_location: 'header' },
    ]);
  });

  it('NFR20 carries lead_source and lead_location only', () => {
    const tag = startedTag();

    trackLead('phone', 'footer', tag);

    expect(Object.keys(lastCommand()?.[2] as object)).toEqual(['lead_source', 'lead_location']);
  });

  it('AC36 names each place of a contact channel: the header, the mobile menu and the footer', () => {
    const tag = startedTag();

    trackLead('kakaotalk', 'mobile_menu', tag);

    expect(lastCommand()?.[2]).toEqual({ lead_source: 'kakaotalk', lead_location: 'mobile_menu' });
  });

  it('AC37 sends nothing on a page whose tag never started, as with no ID', () => {
    trackLead('zalo', 'footer', createGoogleTag());

    expect(window.dataLayer).toBeUndefined();
  });

  it('goes to the Google tag of the page by default', async () => {
    vi.resetModules();
    const { googleTag } = await import('~/lib/analytics/gtag');
    const lead = await import('~/lib/analytics/lead');
    const event = vi.spyOn(googleTag, 'event');

    lead.trackLead('line', 'footer');

    expect(event).toHaveBeenCalledWith('generate_lead', {
      lead_source: 'line',
      lead_location: 'footer',
    });
  });
});
