import { afterEach, describe, expect, it, vi } from 'vitest';

import { createGoogleTag, type GoogleTag } from '~/lib/analytics/gtag';
import { LEAD_EVENT, trackLead } from '~/lib/analytics/lead';

// The event of a contact (AC36, NFR20 of PCAR-8): `generate_lead` with the channel and the place of the click, and
// nothing else, so no personal data reaches Google.

/** A Google tag that has started, as on a page with IDs after the first click or tap of the visitor. */
function startedTag(): GoogleTag {
  const tag = createGoogleTag();
  tag.start(['G-TEST000000']);
  document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return tag;
}

function lastCommand(): unknown[] | undefined {
  const last = window.dataLayer?.at(-1);
  return last === undefined ? undefined : Array.from(last as ArrayLike<unknown>);
}

afterEach(() => {
  vi.restoreAllMocks();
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

  it.each(['routes_empty', 'routes_cta'] as const)(
    'Epic PCAR-52 names %s, a place of the chat buttons of the list of routes (USR-ROUT01.12, .13)',
    (location) => {
      const tag = startedTag();

      trackLead('whatsapp', location, tag);

      expect(lastCommand()?.[2]).toEqual({ lead_source: 'whatsapp', lead_location: location });
    },
  );

  it.each(['route_cta', 'route_contact_bar'] as const)(
    'AC21 names %s, a place of the chat buttons of a route page (USR-ROUT02.19, .21)',
    (location) => {
      const tag = startedTag();

      trackLead('whatsapp', location, tag);

      expect(lastCommand()?.[2]).toEqual({ lead_source: 'whatsapp', lead_location: location });
    },
  );

  it.each(['day_trips_empty', 'day_trips_cta'] as const)(
    'Epic PCAR-104 names %s, a place of the chat buttons of the list of day trips (USR-TRIP01.12, .13)',
    (location) => {
      const tag = startedTag();

      trackLead('whatsapp', location, tag);

      expect(lastCommand()?.[2]).toEqual({ lead_source: 'whatsapp', lead_location: location });
    },
  );

  it.each(['day_trip_cta', 'day_trip_contact_bar'] as const)(
    'Epic PCAR-104 names %s, a place of the chat buttons of the page of a tour (USR-TRIP02.23, .25)',
    (location) => {
      const tag = startedTag();

      trackLead('whatsapp', location, tag);

      expect(lastCommand()?.[2]).toEqual({ lead_source: 'whatsapp', lead_location: location });
    },
  );

  it('Epic PCAR-104 names day_trip_form, the button of the WhatsApp form of a tour (USR-TRIP02.20)', () => {
    const tag = startedTag();

    trackLead('whatsapp', 'day_trip_form', tag);

    expect(lastCommand()?.[2]).toEqual({
      lead_source: 'whatsapp',
      lead_location: 'day_trip_form',
    });
  });

  it.each(['about_cta', 'how_booking_cta', 'faq_contact'] as const)(
    'Epic PCAR-152 names %s, a place of the chat buttons of an information page (USR-INFO01.8, USR-INFO03.5, USR-INFO04.4)',
    (location) => {
      const tag = startedTag();

      trackLead('whatsapp', location, tag);

      expect(lastCommand()?.[2]).toEqual({ lead_source: 'whatsapp', lead_location: location });
    },
  );

  it.each(['cars_ask', 'cars_cta'] as const)(
    'Epic PCAR-154 names %s, a place of the buttons of the page of the cars (USR-FLT01.8, .10)',
    (location) => {
      const tag = startedTag();

      trackLead('whatsapp', location, tag);

      expect(lastCommand()?.[2]).toEqual({ lead_source: 'whatsapp', lead_location: location });
    },
  );

  it('Epic PCAR-154 names drivers_cta, the chat buttons at the end of the page of the drivers (USR-FLT02.8)', () => {
    const tag = startedTag();

    trackLead('whatsapp', 'drivers_cta', tag);

    expect(lastCommand()?.[2]).toEqual({ lead_source: 'whatsapp', lead_location: 'drivers_cta' });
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
