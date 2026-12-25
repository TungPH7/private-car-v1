import { describe, expect, it, vi } from 'vitest';

import { CtaBand } from '~/features/routes/components/cta-band';
import { trackLead } from '~/lib/analytics/lead';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52. The call to action under the route cards (USR-ROUT01.13), used again at the end of a route page
// (USR-ROUT02.19) with its own words: a band with a heading, a line of text and the chat buttons of the configuration,
// with no message written in advance; each button sends generate_lead with the lead_location of the band. No band at
// all when no channel has a value.

// The chat buttons send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const CHANNELS = buildContactLinks({ whatsapp: '15555550100', phone: '15555550102' });

describe('<CtaBand />', () => {
  it('is a section named by its H2', () => {
    renderWithProviders(
      <CtaBand
        title="Can't find your route?"
        text="Message us with where you want to go."
        contactLinks={CHANNELS}
        location="routes_cta"
      />,
    );

    expect(screen.getByRole('region', { name: "Can't find your route?" })).toContainElement(
      screen.getByRole('heading', { level: 2, name: "Can't find your route?" }),
    );
  });

  it('says what to do under its heading', () => {
    renderWithProviders(
      <CtaBand
        title="Can't find your route?"
        text="Message us with where you want to go."
        contactLinks={CHANNELS}
        location="routes_cta"
      />,
    );

    expect(screen.getByText('Message us with where you want to go.')).toBeInTheDocument();
  });

  it('has a chat button for each channel of the configuration, opening it with no message written in advance', () => {
    renderWithProviders(
      <CtaBand
        title="Can't find your route?"
        text="Message us with where you want to go."
        contactLinks={CHANNELS}
        location="routes_cta"
      />,
    );

    const band = screen.getByRole('region', { name: "Can't find your route?" });

    expect(
      within(band)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Call', 'tel:+15555550102'],
    ]);
  });

  it('sends generate_lead with the lead_location it is given when a button is clicked', () => {
    renderWithProviders(
      <CtaBand
        title="Can't find your route?"
        text="Message us with where you want to go."
        contactLinks={CHANNELS}
        location="routes_cta"
      />,
    );

    fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));

    expect(trackLead).toHaveBeenCalledWith('whatsapp', 'routes_cta');
  });

  it('keeps its decoration, the dashed road and the car, from assistive technology', () => {
    const { container } = renderWithProviders(
      <CtaBand
        title="Can't find your route?"
        text="Message us with where you want to go."
        contactLinks={CHANNELS}
        location="routes_cta"
      />,
    );

    expect(container.querySelector('.ld-cta__deco')).toHaveAttribute('aria-hidden', 'true');
  });

  // Epic PCAR-140 (PCAR-148), AC21 and AC24: the narrow group is of the route page; the other pages keep their band.
  it('keeps its chat buttons in a narrow group only when asked to', () => {
    const band = (narrowActions?: true) => (
      <CtaBand
        title="Ready to book? Message us."
        text="Tell us the date and the number of passengers."
        contactLinks={CHANNELS}
        location="route_cta"
        {...(narrowActions && { narrowActions })}
      />
    );

    const { rerender } = renderWithProviders(band());
    expect(screen.getByRole('list').className).toBe('ld-chat');
    expect(screen.getByRole('heading').className).toBe('ld-cta__title');

    rerender(band(true));
    expect(screen.getByRole('list').className).toMatch(/^ld-chat .*narrowActions/);
  });

  it('is not there when no channel has a value', () => {
    const { container } = renderWithProviders(
      <CtaBand
        title="Can't find your route?"
        text="Message us with where you want to go."
        contactLinks={[]}
        location="routes_cta"
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
