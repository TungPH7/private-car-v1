import { useEffect, useRef, useState } from 'react';

import { type LeadLocation, trackLead } from '~/lib/analytics/lead';

/** How long the button says "Copied" (USR-BOOK01.7). */
const COPIED_MS = 2000;

export type CopyState = 'idle' | 'copied' | 'failed';

/**
 * The button "Copy ID" of WeChat: it puts the ID on the clipboard and says so for two seconds. A browser that has no
 * clipboard, or refuses it, leaves the ID to be copied by hand (NFR16 of PCAR-152). A press is a contact, so it sends
 * generate_lead with the place of the button, and never the ID (AC17, NFR10); a button with no place sends nothing, as
 * the one of the app chooser, whose section of WeChat has already sent its lead.
 */
export function useCopyId(id: string, location: LeadLocation | undefined) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    if (location !== undefined) trackLead('wechat', location);
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(id);
      setState('copied');
      timer.current = window.setTimeout(() => setState('idle'), COPIED_MS);
    } catch {
      setState('failed');
    }
  };

  return { state, copy };
}
