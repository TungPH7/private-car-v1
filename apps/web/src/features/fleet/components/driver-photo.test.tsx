import { describe, expect, it } from 'vitest';

import { DriverPhoto } from '~/features/fleet/components/driver-photo';
import { DEMO_AN } from '~/testing/drivers';
import { renderWithProviders, screen } from '~/testing/render';

// Epic PCAR-154. The portrait of a driver (USR-FLT02.2, .3; NFR3, NFR9): straight from /driver-photos, never through
// /_next/image, whose cache would outlive the photo of a hidden driver.

const KEY = DEMO_AN.photo.key;

describe('<DriverPhoto />', () => {
  it('NFR9 reads the large photo from the web itself, with its size, lazily', () => {
    renderWithProviders(<DriverPhoto photo={DEMO_AN.photo} size="large" alt="Demo An" />);

    const image = screen.getByRole('img', { name: 'Demo An' });
    expect(image).toHaveAttribute('src', `/driver-photos/${KEY}-large.jpg`);
    expect(image).not.toHaveAttribute('srcset');
    expect(image).toHaveAttribute('width', '840');
    expect(image).toHaveAttribute('height', '1050');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).not.toHaveAttribute('fetchpriority');
  });

  it('NFR3 reads the small square for a round photo, which is decorative', () => {
    const { container } = renderWithProviders(
      <DriverPhoto photo={DEMO_AN.photo} size="small" alt="" />,
    );

    const image = container.querySelector('img');
    expect(image).toHaveAttribute('src', `/driver-photos/${KEY}-small.jpg`);
    expect(image).toHaveAttribute('width', '216');
    expect(image).toHaveAttribute('height', '216');
    expect(image).toHaveAttribute('alt', '');
  });

  it('NFR3 loads the photo of the first profile first', () => {
    renderWithProviders(<DriverPhoto photo={DEMO_AN.photo} size="large" alt="Demo An" priority />);

    const image = screen.getByRole('img');
    expect(image).toHaveAttribute('fetchpriority', 'high');
    expect(image).toHaveAttribute('loading', 'eager');
  });
});
