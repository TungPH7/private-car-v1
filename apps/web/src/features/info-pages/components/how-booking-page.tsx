import { useId } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { CheckIcon } from '~/components/icon';
import { Markdown, MarkdownTitle } from '~/components/markdown';
import { defaultLocale, isLocale } from '~/config/i18n';
import { PageIntro } from '~/features/info-pages/components/page-intro';
import { splitByHeading, type TextPart } from '~/features/info-pages/model/info-sections';
import { textLangOf } from '~/features/info-pages/model/text-lang';
import { CtaBand } from '~/features/routes/components/cta-band';
import { type InfoPageResponse } from '~/lib/info-pages/info-page-schema';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { parseMarkdown } from '~/lib/markdown/parse-markdown';
import { type ContactLink } from '~/lib/site-settings/contact-links';

import styles from './how-booking-page.module.css';

export interface HowBookingPageProps {
  /** The text of the admin, in English while there is none in the language of the page (AC5). */
  readonly content: InfoPageResponse;
  /** The brand of the configuration, written where the text says `{brand}`. */
  readonly brandName: string;
  /** The channels that show, in the order of the footer. */
  readonly contactLinks: readonly ContactLink[];
}

/**
 * How booking works (USR-INFO03 of docs/specs/PCAR-152/design.md; AC5, AC7), whose every word but the call to action is
 * one Markdown text of the admin: the text before the first `##` is the lead [2]; the first `##` is the band of steps,
 * a numbered step for each `###` [3]; each next `##` is a card, a row for each `###` [4]. A `##` with no `###` shows its
 * text as plain paragraphs, so no word is lost. The band lies from edge to edge, so each block has a column of its own.
 * A server component.
 */
export function HowBookingPage({ content, brandName, contactLinks }: HowBookingPageProps) {
  const t = useTranslations('InfoPages.how');
  const activeLocale = useLocale();
  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const textLang = textLangOf(content.contentLocale, locale);
  const { before: lead, parts } = splitByHeading(parseMarkdown(content.body), 2);
  const [steps, ...cards] = parts;

  return (
    <>
      <div className={styles.column}>
        <PageIntro
          page="how-booking-works"
          title={fillBrand(content.title, brandName)}
          lead={lead.length > 0 ? <Markdown blocks={lead} brand={brandName} /> : null}
          textLang={textLang}
        />
      </div>

      {steps ? <Steps section={steps} brandName={brandName} textLang={textLang} /> : null}

      {cards.length > 0 ? (
        <div className={`${styles.column} ${styles.cards}`}>
          {/* The sections of a text have no id and never change place, so their index is their key. */}
          {cards.map((card, index) => (
            <Card key={index} section={card} brandName={brandName} textLang={textLang} />
          ))}
        </div>
      ) : null}

      {contactLinks.length > 0 ? (
        <div className={`${styles.column} ${styles.cta}`}>
          <CtaBand
            title={t('ctaTitle')}
            text={t('ctaText')}
            contactLinks={contactLinks}
            location="how_booking_cta"
            narrowActions
          />
        </div>
      ) : null}
    </>
  );
}

interface SectionProps {
  readonly section: TextPart;
  readonly brandName: string;
  readonly textLang: string | undefined;
}

/** The band of steps (USR-INFO03.3). */
function Steps({ section, brandName, textLang }: SectionProps) {
  const titleId = useId();
  const { before: intro, parts: steps } = splitByHeading(section.blocks, 3);
  return (
    <section className={styles.band} aria-labelledby={titleId} lang={textLang}>
      <div className={styles.column}>
        <h2 id={titleId} className={styles.bandTitle}>
          <MarkdownTitle spans={section.title} brand={brandName} />
        </h2>
        {intro.length > 0 ? (
          <div className={`ld-prose ${styles.bandText}`}>
            <Markdown blocks={intro} brand={brandName} />
          </div>
        ) : null}
        {steps.length > 0 ? (
          <ol className={`ld-steps ${styles.steps}`}>
            {steps.map((step, index) => (
              <li key={index} className="ld-step">
                <span className="ld-step__num" aria-hidden="true">
                  {index + 1}
                </span>
                <h3 className="ld-step__title">
                  <MarkdownTitle spans={step.title} brand={brandName} />
                </h3>
                <div className={`ld-step__text ${styles.stepText}`}>
                  <Markdown blocks={step.blocks} brand={brandName} />
                </div>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </section>
  );
}

/** A card of information (USR-INFO03.4). Every row has the same icon: the admin may add, drop or move a row. */
function Card({ section, brandName, textLang }: SectionProps) {
  const titleId = useId();
  const { before: intro, parts: rows } = splitByHeading(section.blocks, 3);
  return (
    <section className={styles.card} aria-labelledby={titleId} lang={textLang}>
      <h2 id={titleId} className={styles.cardTitle}>
        <MarkdownTitle spans={section.title} brand={brandName} />
      </h2>
      {intro.length > 0 ? (
        <div className={styles.cardText}>
          <Markdown blocks={intro} brand={brandName} />
        </div>
      ) : null}
      {rows.length > 0 ? (
        <ul className={styles.rows}>
          {rows.map((row, index) => (
            <li key={index} className={styles.row}>
              <CheckIcon />
              <div className={styles.rowBody}>
                <h3 className={styles.rowTitle}>
                  <MarkdownTitle spans={row.title} brand={brandName} />
                </h3>
                <div className={styles.rowText}>
                  <Markdown blocks={row.blocks} brand={brandName} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
