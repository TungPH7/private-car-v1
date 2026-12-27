'use client';

import { PinIcon } from '~/components/icon';
import { useHydrated } from '~/components/use-hydrated';
import { useContactMap } from '~/features/contact/components/use-contact-map';

import styles from './contact-map.module.css';

export interface ContactMapProps {
  /** The embed link of Google Maps, whose format `site-settings-schema.ts` has checked (NFR9). */
  readonly embedUrl: string;
  /** The name of the frame for a screen reader. */
  readonly title: string;
  /** The text of the button that loads the map at once. */
  readonly showLabel: string;
}

/**
 * The map of the Contact page (USR-INFO02.7, `ld-map`; AC11 of PCAR-152). Its box of 4:3 holds the place, with a pin and
 * "Show map", until `useContactMap` lets the frame load, so nothing moves and nothing of Google comes with the page.
 * The button works by script only: until the page hydrates it keeps its place and does not show. "Open in Google Maps",
 * a plain link, is the page's own, under this box.
 */
export function ContactMap({ embedUrl, title, showLabel }: ContactMapProps) {
  const { isShown, showOnPress, placeRef, frameRef } = useContactMap();
  const hydrated = useHydrated();

  return (
    <div className="ld-map" ref={placeRef}>
      {isShown ? (
        <iframe ref={frameRef} src={embedUrl} title={title} allowFullScreen />
      ) : (
        <>
          <PinIcon className="ld-map__pin" />
          <button
            type="button"
            className={`ld-btn ld-btn--secondary ${hydrated ? '' : styles.waiting}`}
            onClick={showOnPress}
          >
            {showLabel}
          </button>
        </>
      )}
    </div>
  );
}
