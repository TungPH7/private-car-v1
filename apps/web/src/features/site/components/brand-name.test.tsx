import { describe, expect, it } from 'vitest';

import { BrandNameProvider, useBrandName } from '~/features/site/components/brand-name';
import { renderWithProviders, screen } from '~/testing/render';

function ShowBrand() {
  return <p>{useBrandName()}</p>;
}

// The brand name of the configuration (AC30) for the client components under the layout, such as the title of the
// page of a render error.
describe('useBrandName', () => {
  it('reads the brand name the layout provides', () => {
    renderWithProviders(
      <BrandNameProvider brandName="Hoi An Cars">
        <ShowBrand />
      </BrandNameProvider>,
    );

    expect(screen.getByText('Hoi An Cars')).toBeInTheDocument();
  });

  it('falls back to the default brand name of the web outside the layout', () => {
    renderWithProviders(<ShowBrand />);

    expect(screen.getByText('Lantern Drivers')).toBeInTheDocument();
  });
});
