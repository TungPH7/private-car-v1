import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ContactMap } from '~/features/contact/components/contact-map';
import { act, fireEvent, renderWithProviders, screen } from '~/testing/render';

// The map of the Contact page (AC11 of PCAR-152; NFR2; USR-INFO02.7): nothing of Google loads with the page. The frame
// comes once the visitor has scrolled, the place of the map is on the screen and the page stands still, or at once on
// "Show map". jsdom has no IntersectionObserver: the test plays the browser.

const EMBED_URL = 'https://www.google.com/maps/embed?pb=!1m14!1m12';

/** Tells the component whether its place is on the screen, as the browser does. */
let setInView: (inView: boolean) => void;

class FakeIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    setInView = (isIntersecting) => {
      act(() => {
        callback(
          [{ isIntersecting } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        );
      });
    };
  }
  observe() {}
  disconnect() {}
}

const scroll = () => fireEvent.scroll(window);
const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const frame = () => screen.queryByTitle('Map of our office');

function renderMap() {
  renderWithProviders(
    <ContactMap embedUrl={EMBED_URL} title="Map of our office" showLabel="Show map" />,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('<ContactMap />', () => {
  it('AC11 keeps the map out of the page while nobody scrolls, even with its place on the first screen', () => {
    renderMap();
    setInView(true);
    wait(5000);

    expect(frame()).toBeNull();
    expect(screen.getByRole('button', { name: 'Show map' })).toBeInTheDocument();
  });

  it('AC11 loads the saved link in a named frame once the page stands still on the map', () => {
    renderMap();
    scroll();
    setInView(true);
    wait(199);
    expect(frame()).toBeNull();

    wait(1);

    expect(frame()).toHaveAttribute('src', EMBED_URL);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('NFR2 waits while the page is still moving, and when it has moved past the map', () => {
    renderMap();
    setInView(true);
    scroll();
    wait(150);
    scroll();
    wait(150);
    expect(frame()).toBeNull();

    setInView(false);
    wait(5000);
    expect(frame()).toBeNull();
  });

  it('AC11 loads the map on "Show map", and moves the focus into it', () => {
    renderMap();

    fireEvent.click(screen.getByRole('button', { name: 'Show map' }));

    expect(frame()).toHaveAttribute('src', EMBED_URL);
    expect(frame()).toHaveFocus();
  });

  it('leaves the focus where it is when the map loads by itself, unless its button had it', () => {
    renderMap();
    scroll();
    setInView(true);
    wait(200);
    expect(frame()).not.toHaveFocus();
  });

  it('keeps the focus in place when the map takes the place of its focused button', () => {
    renderMap();
    screen.getByRole('button', { name: 'Show map' }).focus();
    scroll();
    setInView(true);
    wait(200);

    expect(frame()).toHaveFocus();
  });
});
