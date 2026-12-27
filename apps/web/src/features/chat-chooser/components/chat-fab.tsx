'use client';

import { useEffect, useState } from 'react';

import { useTranslations } from 'next-intl';

import { ChatIcon, XIcon } from '~/components/icon';
import { useContactHref } from '~/components/use-contact-href';
import { useHydrated } from '~/components/use-hydrated';
// A type import: under `verbatimModuleSyntax`, `import { type … }` would put the chooser in the script of every page.
import type { ChatSheet, ChatSheetContent } from '~/features/chat-chooser/components/chat-sheet';
import { closeChooser, openChooser, setSheetLoader, useChooserRequest } from '~/lib/chat/chooser';

const importSheet = () => import('~/features/chat-chooser/components/chat-sheet');

/** Runs once the page has loaded and the browser is idle; Safari has no idle callback. Returns how to call it off. */
function afterLoad(run: () => void): () => void {
  const controller = new AbortController();
  const whenIdle = () => {
    if (controller.signal.aborted) return;
    if ('requestIdleCallback' in window) window.requestIdleCallback(run);
    else setTimeout(run);
  };
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true, signal: controller.signal });
  return () => controller.abort();
}

/**
 * The floating contact button (USR-BOOK01.1 of PCAR-152, `ld-chatfab`; AC12), at the end of every page while a contact
 * channel shows, and the host of the app chooser, which it opens and closes. The chooser is a script of its own, asked
 * for only after the page has loaded, so it costs the first load nothing (NFR1). Until the page hydrates, and with no
 * script at all, the button is a link to the Contact page (NFR16).
 */
export function ChatFab(content: ChatSheetContent) {
  const t = useTranslations('ChatChooser');
  const tHeader = useTranslations('Header');
  const contactHref = useContactHref();
  const hydrated = useHydrated();
  const request = useChooserRequest();
  const [Sheet, setSheet] = useState<typeof ChatSheet | null>(null);
  const isOpen = request !== null;

  useEffect(
    () =>
      setSheetLoader(async () => {
        const loaded = await importSheet();
        setSheet(() => loaded.ChatSheet);
      }),
    [],
  );

  useEffect(
    () =>
      afterLoad(() => {
        // Only a head start: the click asks for the chooser again, and handles the failure.
        importSheet().catch(() => undefined);
      }),
    [],
  );

  const label = <span className="ld-chatfab__label">{t('button')}</span>;

  if (!hydrated) {
    return (
      <a className="ld-chatfab" href={contactHref} aria-label={tHeader('chat')}>
        <ChatIcon />
        {label}
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        className="ld-chatfab"
        aria-label={tHeader('chat')}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={({ currentTarget }) => {
          if (isOpen) closeChooser();
          else {
            void openChooser(
              { location: 'floating_button', opener: currentTarget, wechat: false },
              contactHref,
            );
          }
        }}
      >
        {isOpen ? <XIcon /> : <ChatIcon />}
        {label}
      </button>
      {request !== null && Sheet !== null ? <Sheet {...content} request={request} /> : null}
    </>
  );
}
