'use client';

import { CheckIcon, CopyIcon } from '~/components/icon';
import { useHydrated } from '~/components/use-hydrated';
import { type CopyState, useCopyId } from '~/features/contact/components/use-copy-id';
import { type LeadLocation } from '~/lib/analytics/lead';

import styles from './copy-id.module.css';

/** The strings of the button, in the language of the page. The server gives them, so no other page carries them. */
export interface CopyIdLabels {
  readonly copy: string;
  /** On the button, while the ID has just been copied. */
  readonly copied: string;
  /** What a screen reader says then. */
  readonly copiedStatus: string;
  /** Under the button, when the browser does not let the page copy. */
  readonly copyFailed: string;
}

export interface CopyIdProps {
  /** The WeChat ID of the configuration, its format checked. */
  readonly id: string;
  readonly labels: CopyIdLabels;
  /** The lead_location of the generate_lead a press sends; none in the app chooser, which has sent its own (AC17). */
  readonly location?: LeadLocation;
}

/**
 * The WeChat ID with its button "Copy ID" (USR-INFO02.5, `ld-copyid`; AC10, AC17 of PCAR-152). The ID is plain text, so
 * a guest can also select it. The button works by script only: until the page hydrates it keeps its place and does not
 * show, so nothing moves and a page with no script has no dead button.
 */
export function CopyId({ id, labels, location }: CopyIdProps) {
  const { state, copy } = useCopyId(id, location);
  const hydrated = useHydrated();
  const isCopied = state === 'copied';
  const statusText: Record<CopyState, string> = {
    idle: '',
    copied: labels.copiedStatus,
    failed: labels.copyFailed,
  };

  return (
    <>
      <p className="ld-copyid">
        <span>{id}</span>
        <button
          type="button"
          className={`ld-btn ld-btn--secondary ld-btn--sm ${hydrated ? '' : styles.waiting}`}
          onClick={() => void copy()}
        >
          {isCopied ? <CheckIcon /> : <CopyIcon />}
          {isCopied ? labels.copied : labels.copy}
        </button>
      </p>
      <p role="status" className={state === 'failed' ? styles.failed : styles.spoken}>
        {statusText[state]}
      </p>
    </>
  );
}
