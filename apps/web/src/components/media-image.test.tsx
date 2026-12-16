import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { MediaImage } from '~/components/media-image';

// Epic PCAR-52. An image of the api on the web (NFR5, NFR14; section "Ảnh" of the plan, "next/image"): next/image of
// the web, from /media/<key>.jpg on its own host, WebP in the sizes of `sizes`, with the width and height of the api so
// the page does not shift (CLS 0). Lazy, except the one image of a page that loads first: the cover of a route page or
// the image of the first card, with fetchpriority="high" (USR-ROUT01, USR-ROUT02). A route or place without an image
// shows the ld-photo placeholder in the same box, hidden from assistive technology.

const COVER = { key: '5eed0000000000000000000000000001', width: 1280, height: 854 } as const;
const SIZES = '(min-width: 900px) 1200px, 100vw';
const ALT = 'Private car route from Da Nang to Hoi An';

/** The URLs of the `src` and of every candidate of the `srcset` of an img, decoded. */
function imageSources(image: HTMLElement): URL[] {
  const srcset = image.getAttribute('srcset') ?? '';
  const candidates = srcset
    .split(',')
    .map((candidate) => candidate.trim().split(/\s+/)[0] ?? '')
    .filter(Boolean);
  return [image.getAttribute('src') ?? '', ...candidates].map(
    (source) => new URL(source, 'https://site.example.test'),
  );
}

describe('an image of the api', () => {
  test('NFR14 every source is /_next/image of the web for /media/<key>.jpg, never a host of its own', () => {
    render(<MediaImage image={COVER} alt={ALT} sizes={SIZES} />);

    const sources = imageSources(screen.getByRole('img', { name: ALT }));

    expect(sources.length).toBeGreaterThan(1);
    for (const source of sources) {
      expect(source.origin).toBe('https://site.example.test');
      expect(source.pathname).toBe('/_next/image');
      expect(source.searchParams.get('url')).toBe(`/media/${COVER.key}.jpg`);
    }
  });

  test('NFR5 has the width and height of the api, so the page does not shift', () => {
    render(<MediaImage image={COVER} alt={ALT} sizes={SIZES} />);

    const image = screen.getByRole('img', { name: ALT });

    expect(image).toHaveAttribute('width', '1280');
    expect(image).toHaveAttribute('height', '854');
  });

  test('NFR5 has the sizes it is given and a srcset of widths for them', () => {
    render(<MediaImage image={COVER} alt={ALT} sizes={SIZES} />);

    const image = screen.getByRole('img', { name: ALT });

    expect(image).toHaveAttribute('sizes', SIZES);
    expect(image.getAttribute('srcset')).toMatch(/ \d+w(,|$)/);
  });

  test('NFR5 is lazy, with no fetch priority, by default', () => {
    render(<MediaImage image={COVER} alt={ALT} sizes={SIZES} />);

    const image = screen.getByRole('img', { name: ALT });

    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).not.toHaveAttribute('fetchpriority');
  });

  test('NFR5 loads first with priority: fetchpriority="high" and not lazy', () => {
    render(<MediaImage image={COVER} alt={ALT} sizes={SIZES} priority />);

    const image = screen.getByRole('img', { name: ALT });

    expect(image).toHaveAttribute('fetchpriority', 'high');
    expect(image).not.toHaveAttribute('loading', 'lazy');
  });

  test('NFR5 loads at once with eager, not lazy, but with no fetch priority: the second card of the route list', () => {
    render(<MediaImage image={COVER} alt={ALT} sizes={SIZES} eager />);

    const image = screen.getByRole('img', { name: ALT });

    expect(image).toHaveAttribute('loading', 'eager');
    expect(image).not.toHaveAttribute('fetchpriority');
  });

  test('keeps an empty alt for a decorative image, such as a stop beside its name', () => {
    const { container } = render(<MediaImage image={COVER} alt="" sizes="96px" />);

    const image = container.querySelector('img');

    expect(image).toHaveAttribute('alt', '');
  });

  test('takes the class of its box', () => {
    render(<MediaImage image={COVER} alt={ALT} sizes={SIZES} className="ld-route-card__media" />);

    expect(screen.getByRole('img', { name: ALT })).toHaveClass('ld-route-card__media');
  });
});

describe('no image', () => {
  test('shows a placeholder in the box of the image, hidden from assistive technology', () => {
    const { container } = render(
      <MediaImage image={null} alt={ALT} sizes={SIZES} className="ld-route-card__media" />,
    );

    const placeholder = container.firstElementChild;

    expect(container.querySelector('img')).toBeNull();
    expect(placeholder).toHaveClass('ld-route-card__media');
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  test('shows the placeholder with no class of its own when it is given none', () => {
    const { container } = render(<MediaImage image={null} alt="" sizes="96px" />);

    expect(container.childElementCount).toBe(1);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});
