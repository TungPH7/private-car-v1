import { type ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import styles from './routes-intro.module.css';

/** The highlighted words of the H1, which each language marks with `<accent>`: blue, on one line, underlined. */
export function Accent(chunks: ReactNode) {
  return (
    <span className={styles.accent}>
      {chunks}
      {/* The curved underline in the accent colour, decoration only, as on the H1 of the home page. */}
      <svg viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true">
        <path d="M3 12C70 4 200 2 297 9" />
      </svg>
    </span>
  );
}

/** A place where the H1 may break, in Japanese and Chinese, which have no spaces between their words. */
export function WordBreak() {
  return <wbr />;
}

export interface RoutesIntroProps {
  /** The id of the H1, which names the list of cards under it. */
  readonly titleId: string;
}

/**
 * The top of the route list (USR-ROUT01.2–.4), in the style of the hero but smaller, as it is not one: the label with
 * its dash, the one H1 of the page with the primary keyword of its language and its highlighted words, and the
 * description, in the words of the SEO section of the SPEC of PCAR-52.
 */
export function RoutesIntro({ titleId }: RoutesIntroProps) {
  const t = useTranslations('Routes');

  return (
    <div className={styles.intro}>
      {/* USR-ROUT01.2: a label, not a heading. */}
      <p className="ld-eyebrow">{t('eyebrow')}</p>
      {/* USR-ROUT01.3 */}
      <h1 id={titleId} className={styles.title}>
        {t.rich('title', { accent: Accent, wbr: WordBreak })}
      </h1>
      {/* USR-ROUT01.4 */}
      <p className={styles.lead}>{t('lead')}</p>
    </div>
  );
}
