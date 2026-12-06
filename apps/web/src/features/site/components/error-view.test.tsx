import { describe, expect, it } from 'vitest';

import { ErrorView } from '~/features/site/components/error-view';
import { renderWithProviders, screen } from '~/testing/render';

// A link home, as NotFoundView builds it from the locale of the page.
const HOME = '/en';

// The content block of USR-ERR01 of PCAR-8 [2]–[5], shared by the 404 page and the page of a render error: a label, the
// one H1 of the page, a description and one action, inside the main landmark.
describe('<ErrorView />', () => {
  it('shows the label, the heading as the one H1, the description and the action', () => {
    renderWithProviders(
      <ErrorView
        label="Error 404"
        heading="Page not found"
        description="The page you opened does not exist or has moved."
        action={<a href={HOME}>Back to home</a>}
      />,
    );

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent('Error 404');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(main).toHaveTextContent('The page you opened does not exist or has moved.');
    expect(screen.getByRole('link', { name: 'Back to home' })).toBeInTheDocument();
  });

  it('shows no label when it has none, as on the page of a render error', () => {
    renderWithProviders(
      <ErrorView
        heading="Something went wrong"
        description="Please try again in a moment."
        action={<button type="button">Try again</button>}
      />,
    );

    expect(screen.getByRole('main').firstElementChild?.firstElementChild).toBe(
      screen.getByRole('heading', { level: 1 }),
    );
  });

  it('asks for the solid header, since no image sits behind the bar (USR-ERR01.1)', () => {
    renderWithProviders(
      <ErrorView heading="Page not found" description="Gone." action={<a href={HOME}>Home</a>} />,
    );

    expect(screen.getByRole('main')).toHaveAttribute('data-header', 'solid');
  });
});
