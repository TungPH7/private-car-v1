import { type ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import styles from './home-hero.module.css';

/** The pin of the chip, an outline icon of the design system: aria-hidden, stroke in currentColor. */
function PinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 21s-6.5-5.6-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" />
      <circle cx="12" cy="9.8" r="2.3" />
    </svg>
  );
}

/** The highlighted words of the H1, which each language marks with `<accent>`: blue, on one line, underlined. */
function Accent(chunks: ReactNode) {
  return (
    <span className={styles.accent}>
      {chunks}
      {/* The curved underline in the accent colour, decoration only. */}
      <svg viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true">
        <path d="M3 12C70 4 200 2 297 9" />
      </svg>
    </span>
  );
}

/** A place where the H1 may break, in Japanese and Chinese, which have no spaces between their words. */
function WordBreak() {
  return <wbr />;
}

/**
 * The hero of the home page (USR-HOME01.9 to USR-HOME01.12): one screen tall, edge to edge, its text in the 1200px
 * column, under the header of the layout. A synchronous server component, so the H1, the LCP of the page (NFR4), is in
 * the HTML of the server and waits for no JavaScript. The rating chip [8] and the search bar [13] of the design come
 * with their Epics (F07, F03), so they are not here.
 */
export function HomeHero() {
  const t = useTranslations('Home');

  return (
    <section className={styles.hero}>
      {/* USR-HOME01.12: the placeholder photo, a gradient of sky and sea in CSS, decoration only until the real photo
          of Epic F02, which gets an alt describing the scene. */}
      <div className={styles.photo} data-hero-photo aria-hidden="true" />
      <div className={styles.copy}>
        {/* USR-HOME01.9: a label, not a control. */}
        <p className={`ld-chip ${styles.chip}`}>
          <PinIcon />
          {t('chip')}
        </p>
        {/* USR-HOME01.10: the one H1 of the page, with the primary keyword of its language (SEO section of the SPEC). */}
        <h1 className={styles.title}>{t.rich('title', { accent: Accent, wbr: WordBreak })}</h1>
        {/* USR-HOME01.11 */}
        <p className={styles.lead}>{t('lead')}</p>
      </div>
    </section>
  );
}
