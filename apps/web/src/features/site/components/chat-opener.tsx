'use client';

import { type MouseEvent, type ReactNode } from 'react';

import { useContactHref } from '~/components/use-contact-href';
import { useHydrated } from '~/components/use-hydrated';
import { type LeadLocation } from '~/lib/analytics/lead';
import { openChooser } from '~/lib/chat/chooser';

interface ChatOpenerProps {
  /** Where the button is: the lead_location of the contacts made in the chooser it opens (AC17). */
  location: LeadLocation;
  className: string;
  /** The accessible name, for a button whose text hides, such as "Chat with us" under 900px. */
  ariaLabel?: string | undefined;
  /** Opens the chooser at its section of WeChat (AC15). */
  wechat?: boolean;
  /** The message of the button itself, such as the one of a car, in place of the one of the page. */
  message?: string | undefined;
  /**
   * Runs before the chooser opens, for a button inside a menu: it closes the menu, and returns the button that takes
   * the focus back when the chooser closes (AC13).
   */
  onBeforeOpen?: () => HTMLElement | null;
  children: ReactNode;
}

/**
 * A button that opens the app chooser (USR-BOOK01 of PCAR-152): "Chat with us" of the header and the mobile menu
 * (AC12), every button of WeChat (AC15), and "Ask for this car" (USR-FLT01.8 of PCAR-154). In the HTML of the server it is a link to the Contact page, which has
 * every channel, so it leads somewhere before the page hydrates and with no script at all (NFR16).
 */
export function ChatOpener({
  location,
  className,
  ariaLabel,
  wechat = false,
  message,
  onBeforeOpen,
  children,
}: ChatOpenerProps) {
  const contactHref = useContactHref();
  const hydrated = useHydrated();

  if (!hydrated) {
    return (
      <a className={className} href={contactHref} aria-label={ariaLabel}>
        {children}
      </a>
    );
  }

  const onClick = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    const opener = onBeforeOpen === undefined ? currentTarget : onBeforeOpen();
    void openChooser({ location, opener, wechat, message }, contactHref);
  };

  return (
    <button
      type="button"
      className={className}
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
