import { type ComponentProps, useCallback, useEffect } from 'react';

import { useTranslation } from 'react-i18next';
import { type BlockerFunction, useBlocker } from 'react-router';

import { type ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { paths } from '@/config/paths';

/** What the dialog of the guard needs: `<ConfirmDialog {...useUnsavedGuard(unsaved)} />`, outside a .card. */
type UnsavedGuardDialog = ComponentProps<typeof ConfirmDialog>;

// Asks before a page with unsaved changes is left (ADM-INFO02.1, .9 of PCAR-152): "Bỏ thay đổi chưa lưu?" for a link,
// the Back button or any other move to another page of the admin, and the question of the browser itself for closing
// or reloading the tab. A move inside the page, such as a link of .alert-summary to a field, asks nothing. Neither does
// the way to the sign-in page: the session has ended by then, so there is nowhere to stay.
export function useUnsavedGuard(unsaved: boolean): UnsavedGuardDialog {
  const { t } = useTranslation();

  const leavesThePage = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      unsaved &&
      nextLocation.pathname !== currentLocation.pathname &&
      nextLocation.pathname !== paths.login.getHref(),
    [unsaved],
  );
  const blocker = useBlocker(leavesThePage);

  // Only while there is something to lose: a page with this listener may be left out of the back/forward cache.
  useEffect(() => {
    if (!unsaved) return undefined;
    const askFirst = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', askFirst);
    return () => {
      window.removeEventListener('beforeunload', askFirst);
    };
  }, [unsaved]);

  return {
    open: blocker.state === 'blocked',
    title: t('unsavedGuard.title'),
    description: t('unsavedGuard.description'),
    confirmLabel: t('unsavedGuard.leave'),
    cancelLabel: t('unsavedGuard.stay'),
    onConfirm: () => blocker.proceed?.(),
    onCancel: () => blocker.reset?.(),
  };
}
