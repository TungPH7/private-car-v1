import { useFormatter, useLocale, useTranslations } from 'next-intl';

import { Breadcrumb } from '~/components/breadcrumb';
import { CalendarIcon, ChatIcon } from '~/components/icon';
import { Markdown } from '~/components/markdown';
import { defaultLocale, isLocale, localeSettings } from '~/config/i18n';
import { policyContents } from '~/features/info-pages/model/policy-contents';
import { getPathname } from '~/i18n/navigation';
import { VIETNAM_TIME_ZONE, vietnamDay } from '~/lib/date/vietnam-day';
import {
  CONTACT_HREF,
  infoPageHref,
  type InfoPageResponse,
  type PolicyCode,
  policyCodes,
} from '~/lib/info-pages/info-page-schema';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { parseMarkdown } from '~/lib/markdown/parse-markdown';

import styles from './policy-page.module.css';

export interface PolicyPageProps {
  readonly page: PolicyCode;
  /** The text of the admin, in English while there is none in the language of the page (AC5). */
  readonly content: InfoPageResponse;
  /** The brand of the configuration, written where the text says `{brand}`. */
  readonly brandName: string;
}

/**
 * The one template of the Cancellation policy, the Privacy policy and the Terms (USR-INFO05 of
 * docs/specs/PCAR-152/design.md; AC1, AC2, AC5): the breadcrumb and the H1 [1], the day of the last save [2], the links
 * between the three [3], the table of contents from 900px [4], the text [5] and the way to Contact [6]. A text that is
 * not in the language of the page is marked with its own `lang`; the interface around it stays in that of the page. A
 * server component: everything is in the HTML and works with no script.
 */
export function PolicyPage({ page, content, brandName }: PolicyPageProps) {
  const t = useTranslations('InfoPages');
  const tSeo = useTranslations('Seo');
  const format = useFormatter();
  const activeLocale = useLocale();
  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const textLang =
    content.contentLocale === locale
      ? undefined
      : localeSettings[content.contentLocale].languageTag;
  const updatedAt = new Date(content.contentUpdatedAt);
  const blocks = parseMarkdown(content.body);
  const contents = policyContents(blocks, brandName);

  return (
    <>
      <div className={styles.head}>
        <Breadcrumb
          label={t('breadcrumb')}
          parents={[{ name: tSeo('home'), href: '/' }]}
          current={t(`name.${page}`)}
        />
        <h1 className={styles.title} lang={textLang}>
          {fillBrand(content.title, brandName)}
        </h1>
        <p className={styles.updated}>
          <CalendarIcon />
          <span>
            {t.rich('policy.updated', {
              date: format.dateTime(updatedAt, { dateStyle: 'long', timeZone: VIETNAM_TIME_ZONE }),
              time: (chunks) => <time dateTime={vietnamDay(updatedAt)}>{chunks}</time>,
            })}
          </span>
        </p>
        <nav className={styles.policies} aria-label={t('policy.nav')}>
          <ul className="ld-docs">
            {policyCodes.map((code) => (
              <li key={code}>
                <a
                  className="ld-docs__link"
                  href={getPathname({ href: infoPageHref(code), locale })}
                  aria-current={code === page ? 'page' : undefined}
                >
                  {t(`name.${code}`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className={contents.length > 0 ? styles.columns : undefined}>
        {contents.length > 0 ? (
          <nav className="ld-toc" aria-label={t('policy.contents')}>
            <p className="ld-toc__title">{t('policy.contents')}</p>
            <ol className="ld-toc__list" lang={textLang}>
              {contents.map(({ id, title }) => (
                <li key={id}>
                  <a className="ld-toc__link" href={`#${id}`}>
                    {title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <div className={styles.text}>
          <article className="ld-prose" lang={textLang}>
            <Markdown blocks={blocks} brand={brandName} numberSections />
          </article>
          <aside className={`ld-note ${styles.note}`}>
            <p className="ld-note__text">
              {t(page === 'terms' ? 'policy.questionTerms' : 'policy.question')}
            </p>
            <a
              className="ld-btn ld-btn--secondary"
              href={getPathname({ href: CONTACT_HREF, locale })}
            >
              <ChatIcon />
              {t('policy.contact')}
            </a>
          </aside>
        </div>
      </div>
    </>
  );
}
