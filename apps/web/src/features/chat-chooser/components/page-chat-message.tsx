'use client';

import { useEffect } from 'react';

import { setPageMessage } from '~/lib/chat/chooser';

/**
 * Gives the app chooser the message of the page of a route or a tour, which names it, in place of the one of the site
 * (AC14 of PCAR-152). The page has it from the server; the chooser is in the layout, which does not know the page.
 */
export function PageChatMessage({ message }: { message: string | undefined }) {
  useEffect(() => {
    setPageMessage(message);
    return () => setPageMessage(undefined);
  }, [message]);

  return null;
}
