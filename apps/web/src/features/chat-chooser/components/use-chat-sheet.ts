import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

import { type ChooserRequest, closeChooser } from '~/lib/chat/chooser';
import { keepTabInside } from '~/lib/dom/keep-tab-inside';

/** From here the chooser is a panel over a page that stays free; under it, a modal sheet (`ld-chooser`). */
const PANEL_QUERY = '(min-width: 900px)';

/** The buttons that open the chooser: a click on one while it is open is theirs. */
const OPENER = '[aria-haspopup="dialog"]';

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(PANEL_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const useIsSheet = () =>
  useSyncExternalStore(subscribeToWidth, () => !window.matchMedia(PANEL_QUERY).matches);

/**
 * The behaviour of the app chooser (USR-BOOK01.2, .6, .8 of PCAR-152; AC13, AC15), which is on the page only while it is
 * open.
 *
 * - It opens with the focus on its close button, or on the row of WeChat, in view, when a button of WeChat opened it.
 * - Escape, the close button and a click outside close it: on the scrim under 900px, anywhere on the page from 900px.
 * - Under 900px it is modal: what is behind it is `inert`, Tab wraps inside it, and the page does not scroll (the CSS of
 *   `ld-chooser`).
 */
export function useChatSheet(request: ChooserRequest, onWechatOpen: () => void) {
  const isSheet = useIsSheet();
  const scrimRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wechatRowRef = useRef<HTMLButtonElement>(null);
  const [shownRequest, setShownRequest] = useState(request);
  const [wechatOpen, setWechatOpen] = useState(request.wechat);

  // Another button of the page has asked for the open chooser.
  if (request !== shownRequest) {
    setShownRequest(request);
    if (request.wechat) setWechatOpen(true);
  }

  useEffect(() => {
    const wechatRow = request.wechat ? wechatRowRef.current : null;
    if (wechatRow === null) {
      closeRef.current?.focus();
      return;
    }
    wechatRow.focus();
    wechatRow.parentElement?.scrollIntoView({ block: 'nearest' });
  }, [request]);

  // Undone before the chooser gives the focus back, as nothing inert takes it.
  useLayoutEffect(() => {
    if (!isSheet) return;
    const own: (Element | null)[] = [scrimRef.current, panelRef.current];
    const behind = [...(panelRef.current?.parentElement?.children ?? [])].filter(
      (element) => !own.includes(element) && !element.hasAttribute('inert'),
    );
    for (const element of behind) element.setAttribute('inert', '');
    return () => {
      for (const element of behind) element.removeAttribute('inert');
    };
  }, [isSheet]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeChooser();
      else if (isSheet && panelRef.current) keepTabInside(event, panelRef.current);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isSheet]);

  useEffect(() => {
    if (isSheet) return;
    const onClick = (event: MouseEvent) => {
      const panel = panelRef.current;
      // The path of the click, as its target may have left the page: a click changes the icon of a button.
      const isOwn = event
        .composedPath()
        .some((node) => node === panel || (node instanceof Element && node.matches(OPENER)));
      if (isOwn) return;
      const focused = document.activeElement;
      const tookFocus = focused !== null && focused !== document.body && !panel?.contains(focused);
      closeChooser({ returnFocus: !tookFocus });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [isSheet]);

  const toggleWechat = () => {
    if (!wechatOpen) onWechatOpen();
    setWechatOpen(!wechatOpen);
  };

  return { isSheet, scrimRef, panelRef, closeRef, wechatRowRef, wechatOpen, toggleWechat };
}
