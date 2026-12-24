import { describe, expect, it } from 'vitest';

import { RouteSection } from '~/features/routes/components/route-section';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-140 (PCAR-141): the frame of the five sections of a route page with an H2 (USR-ROUT02.9, .13, .15, .16,
// .18), section "Khung trang" of docs/specs/PCAR-140/plan.md: the id the list of sections links to (NFR7), the H2, a
// chip or a sentence under it, and its own column of 1200px, or a band of bg-alt from edge to edge. The column and
// the spaces are in route-section.module.test.ts.

describe('<RouteSection />', () => {
  it('is a section with the id of its block, named by its H2, with its content', () => {
    renderWithProviders(
      <RouteSection id="included" title="What's included">
        <p>Fuel and driver</p>
      </RouteSection>,
    );

    const section = screen.getByRole('region', { name: "What's included" });
    expect(section).toHaveAttribute('id', 'included');
    expect(section).toContainElement(
      screen.getByRole('heading', { level: 2, name: "What's included" }),
    );
    expect(section).toContainElement(screen.getByText('Fuel and driver'));
  });

  it('puts the lead between the H2 and the content', () => {
    renderWithProviders(
      <RouteSection
        id="stops"
        title="Stops along the way"
        lead="In the order you pass them, from Hue to Hoi An."
      >
        <p>Lang Co</p>
      </RouteSection>,
    );

    expect(screen.getByRole('region').textContent).toBe(
      'Stops along the wayIn the order you pass them, from Hue to Hoi An.Lang Co',
    );
  });

  it('leaves no empty element for a lead that is not there', () => {
    renderWithProviders(
      <RouteSection id="more" title="More routes from Hue">
        <p>Hue to Da Nang</p>
      </RouteSection>,
    );

    expect(screen.getByRole('heading', { level: 2 }).nextElementSibling).toBeNull();
  });

  it('stands on a band of its own only when asked to', () => {
    renderWithProviders(
      <>
        <RouteSection id="stops" title="Stops along the way" band>
          <p>Lang Co</p>
        </RouteSection>
        <RouteSection id="more" title="More routes from Hue">
          <p>Hue to Da Nang</p>
        </RouteSection>
      </>,
    );

    expect(screen.getByRole('region', { name: 'Stops along the way' }).className).toMatch(/band/);
    expect(screen.getByRole('region', { name: 'More routes from Hue' }).className).not.toMatch(
      /band/,
    );
  });
});
