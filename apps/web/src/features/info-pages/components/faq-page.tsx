import { useId } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { PlusIcon } from '~/components/icon';
import { Markdown } from '~/components/markdown';
import { defaultLocale, isLocale } from '~/config/i18n';
import { PageIntro } from '~/features/info-pages/components/page-intro';
import { faqGroupsOf } from '~/features/info-pages/model/faq-groups';
import { textLangOf } from '~/features/info-pages/model/text-lang';
import { ContactLink } from '~/features/site/components/contact-link';
import { type FaqResponse } from '~/lib/info-pages/faq-schema';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { parseMarkdown } from '~/lib/markdown/parse-markdown';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

import styles from './faq-page.module.css';

export interface FaqPageProps {
  /** The questions that show, the English ones while none shows in the language of the page (AC9). */
  readonly content: FaqResponse;
  /** The brand of the configuration, written where a text says `{brand}`. */
  readonly brandName: string;
  /** The channels that show, in the order of the footer. */
  readonly contactLinks: readonly ContactLinkModel[];
}

/**
 * The FAQ (USR-INFO04 of docs/specs/PCAR-152/design.md; AC8, AC9): the breadcrumb, the H1 and the lead of the web [1];
 * a chip for each group with a question, a link to it [2]; the groups, each question a native `details`, the first one of
 * the page open [3]; and the channels to ask on, on the right from 900px and under the questions below [4]. A server
 * component: the chips and the questions work with no script.
 */
export function FaqPage({ content, brandName, contactLinks }: FaqPageProps) {
  const t = useTranslations('InfoPages.faq');
  const askTitleId = useId();
  const activeLocale = useLocale();
  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const textLang = textLangOf(content.contentLocale, locale);
  const groups = faqGroupsOf(content.items);
  const firstQuestion = groups[0]?.items[0];

  return (
    <>
      <PageIntro page="faq" title={t('title')} lead={<p>{t('lead')}</p>} />

      {groups.length > 0 ? (
        <nav className={styles.nav} aria-label={t('groups')}>
          <ul className="ld-faq__nav">
            {groups.map(({ group }) => (
              <li key={group}>
                <a className="ld-faq__chip" href={`#${group}`}>
                  {t(`group.${group}`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <div className={styles.columns}>
        <div className={styles.groups}>
          {groups.map(({ group, items }) => (
            <section key={group} aria-labelledby={group}>
              <h2 id={group} className={styles.groupTitle}>
                {t(`group.${group}`)}
              </h2>
              <div lang={textLang}>
                {items.map((item) => (
                  <details key={item.id} className="ld-faq__item" open={item === firstQuestion}>
                    <summary className="ld-faq__question">
                      {fillBrand(item.question, brandName)}
                      <span className="ld-faq__mark" aria-hidden="true">
                        <PlusIcon />
                      </span>
                    </summary>
                    <div className="ld-faq__answer">
                      <Markdown blocks={parseMarkdown(item.answer)} brand={brandName} />
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        {contactLinks.length > 0 ? (
          <aside className={styles.ask} aria-labelledby={askTitleId}>
            <h2 id={askTitleId} className={styles.askTitle}>
              {t('askTitle')}
            </h2>
            <p className={styles.askText}>{t('askText')}</p>
            <ul className="ld-chat">
              {contactLinks.map((link) => (
                <li key={link.channel}>
                  <ContactLink link={link} location="faq_contact" />
                </li>
              ))}
            </ul>
          </aside>
        ) : null}
      </div>
    </>
  );
}
