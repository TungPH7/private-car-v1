import { type ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { PinIcon } from '~/components/icon';

import styles from './home-hero.module.css';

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

interface HomeHeroProps {
  /**
   * The message bar of PCAR-52 (USR-HOME01.22), which the page composes: it may render nothing, when WhatsApp has no
   * valid number (AC10), and then the hero is as it was before.
   */
  messageBar?: ReactNode;
}

/**
 * The hero of the home page (USR-HOME01.9 to USR-HOME01.12, and USR-HOME01.22 of PCAR-52): one screen tall, edge to
 * edge, its text in the 1200px column, under the header of the layout. A synchronous server component, so the H1, the
 * LCP of the page (NFR4), is in the HTML of the server and waits for no JavaScript. The rating chip [8] of the design
 * comes with its Epic (F07); the message bar of PCAR-52 takes the place of the search bar [13].
 */
export function HomeHero({ messageBar }: HomeHeroProps = {}) {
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
      {/* USR-HOME01.22: empty when the bar renders nothing, and then it takes no room (AC10). */}
      {messageBar ? (
        <div className={styles.bar} data-message-bar>
          {messageBar}
        </div>
      ) : null}
    </section>
  );
}
