import { useEffect, useRef, useState } from 'react';

/** How long the page stands still before the map loads, so its scripts never run in the middle of a scroll (NFR2). */
const STILL_MS = 200;

/**
 * When the map of the Contact page loads (AC11, NFR2 of PCAR-152): the frame of Google takes about 750 KB, so it comes
 * only once the visitor has scrolled, its place is on the screen and the page stands still, or on "Show map". A lazy
 * frame would not do: its place already shows on the first screen of a computer. A map that takes the place of its own
 * button takes the focus too, so the keyboard stays where it was.
 */
export function useContactMap() {
  const [isShown, setIsShown] = useState(false);
  const placeRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const takesFocus = useRef(false);

  const showOnPress = () => {
    takesFocus.current = true;
    setIsShown(true);
  };

  useEffect(() => {
    const place = placeRef.current;
    if (isShown || place === null) return;

    // The browser may put a page back where the visitor left it, before this script runs.
    let hasScrolled = window.scrollY > 0;
    let isInView = false;
    let timer: number | undefined;
    const show = () => {
      takesFocus.current = place.contains(document.activeElement);
      setIsShown(true);
    };
    const waitForStill = () => {
      window.clearTimeout(timer);
      if (hasScrolled && isInView) timer = window.setTimeout(show, STILL_MS);
    };
    const onScroll = () => {
      hasScrolled = true;
      waitForStill();
    };
    const observer = new IntersectionObserver((entries) => {
      isInView = entries.at(-1)?.isIntersecting ?? false;
      waitForStill();
    });

    observer.observe(place);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [isShown]);

  useEffect(() => {
    if (isShown && takesFocus.current) frameRef.current?.focus();
  }, [isShown]);

  return { isShown, showOnPress, placeRef, frameRef };
}
