import { describe, expect, it } from 'vitest';

import { CardRow } from '~/features/routes/components/card-row';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-140 (PCAR-148). The row of cards at the end of a route page (USR-ROUT02.18) and of the page of a tour
// (USR-TRIP02.26): a list in a group with a name, as below 900px it scrolls sideways on its own.

const PLACES = [
  { id: 'hue', name: 'Hue' },
  { id: 'da-nang', name: 'Da Nang' },
];

describe('<CardRow />', () => {
  it('is a group with the name it is given', () => {
    renderWithProviders(
      <CardRow
        label="More routes from Hoi An"
        items={PLACES}
        renderCard={(place) => <p>{place.name}</p>}
      />,
    );

    expect(screen.getByRole('group', { name: 'More routes from Hoi An' })).toBeInTheDocument();
  });

  it('has the card of each item, in the order it is given', () => {
    renderWithProviders(
      <CardRow
        label="More routes from Hoi An"
        items={PLACES}
        renderCard={(place) => <p>{place.name}</p>}
      />,
    );

    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['Hue', 'Da Nang']);
  });
});
