import { type ComponentType, useId } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { CarIcon, ChatIcon, PinIcon, SignIcon, TagIcon } from '~/components/icon';
import { Markdown, MarkdownTitle } from '~/components/markdown';
import { MediaImage } from '~/components/media-image';
import { defaultLocale, isLocale } from '~/config/i18n';
import { PageIntro } from '~/features/info-pages/components/page-intro';
import { splitByHeading, type TextPart } from '~/features/info-pages/model/info-sections';
import { textLangOf } from '~/features/info-pages/model/text-lang';
import { CtaBand } from '~/features/routes/components/cta-band';
import { Link } from '~/i18n/navigation';
import { type InfoPageResponse } from '~/lib/info-pages/info-page-schema';
import { fillBrand } from '~/lib/markdown/fill-brand';
import { parseMarkdown } from '~/lib/markdown/parse-markdown';
import { type ImageRef } from '~/lib/routes/route-schema';
import { type ContactLink } from '~/lib/site-settings/contact-links';

import styles from './about-page.module.css';

/** The list of routes, where each place of "Where we drive" goes. */
const ROUTES_HREF = '/routes';

/** The four strengths (USR-INFO01.5), each with its icon, by their key in `InfoPages.about.strength`. */
const STRENGTHS = [
  { key: 'cars', Icon: CarIcon },
  { key: 'price', Icon: TagIcon },
  { key: 'chat', Icon: ChatIcon },
  { key: 'arrivals', Icon: SignIcon },
] as const satisfies readonly { key: string; Icon: ComponentType }[];

/** The five places (USR-INFO01.7), by their key in `InfoPages.about.place`. */
const PLACES = ['daNang', 'hoiAn', 'hue', 'quangTri', 'quangBinh'] as const;

/** The frame of the photo from 900px: 440px wide, 4:5. */
const PHOTO_WIDTH = 440;
const PHOTO_RATIO = 4 / 5;

/**
 * The width the browser asks for the photo. From 900px its frame is narrow and tall: a wider photo fills the height, so
 * it is drawn wider than the frame and cut on both sides. Below, the frame is as wide as the column, 4:3.
 */
function photoSizes({ width, height }: ImageRef): string {
  const drawn = Math.ceil(PHOTO_WIDTH * Math.max(1, width / height / PHOTO_RATIO));
  return `(min-width: 900px) ${drawn}px, calc(100vw - 2rem)`;
}

export interface AboutPageProps {
  /** The text of the admin, in English while there is none in the language of the page (AC5). */
  readonly content: InfoPageResponse;
  /** The brand of the configuration, written where the text says `{brand}`. */
  readonly brandName: string;
  /** The channels that show, in the order of the footer. */
  readonly contactLinks: readonly ContactLink[];
}

/**
 * About us (USR-INFO01 of docs/specs/PCAR-152/design.md; AC5, AC6): the breadcrumb, the H1 and the lead [1]–[3], with
 * the photo of the admin or a band of colour [4]; the four strengths [5]; each `##` of the admin, its title on the left
 * and its text on the right from 900px [6]; the five places, each a link to the routes [7]; and the call to action [8].
 * A server component.
 */
export function AboutPage({ content, brandName, contactLinks }: AboutPageProps) {
  const t = useTranslations('InfoPages.about');
  const placesTitleId = useId();
  const activeLocale = useLocale();
  const locale = isLocale(activeLocale) ? activeLocale : defaultLocale;
  const textLang = textLangOf(content.contentLocale, locale);
  const { before: lead, parts: sections } = splitByHeading(parseMarkdown(content.body), 2);
  const { image } = content;

  return (
    <>
      <div className={styles.head}>
        <div className={styles.intro}>
          <PageIntro
            page="about"
            title={fillBrand(content.title, brandName)}
            lead={lead.length > 0 ? <Markdown blocks={lead} brand={brandName} /> : null}
            textLang={textLang}
          />
        </div>
        <MediaImage
          image={image}
          alt={t('photoAlt')}
          sizes={image === null ? '' : photoSizes(image)}
          className={styles.photo}
          priority
        />
      </div>

      <ul className={`ld-trust-strip ${styles.strengths}`}>
        {STRENGTHS.map(({ key, Icon }) => (
          <li key={key} className="ld-trust-strip__item">
            <span className="ld-trust-strip__icon">
              <Icon />
            </span>
            <div>
              <p className="ld-trust-strip__title">{t(`strength.${key}.title`)}</p>
              <p className="ld-trust-strip__text">{t(`strength.${key}.text`)}</p>
            </div>
          </li>
        ))}
      </ul>

      {/* The sections of a text have no id and never change place, so their index is their key. */}
      {sections.map((section, index) => (
        <AboutSection key={index} section={section} brandName={brandName} textLang={textLang} />
      ))}

      <section className={styles.block} aria-labelledby={placesTitleId}>
        <h2 id={placesTitleId} className={styles.title}>
          {t('driveTitle')}
        </h2>
        <p className={styles.text}>{t('driveText')}</p>
        <ul className={styles.places}>
          {PLACES.map((place) => (
            <li key={place}>
              <Link className={styles.place} href={ROUTES_HREF}>
                <PinIcon />
                {t(`place.${place}`)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {contactLinks.length > 0 ? (
        <div className={styles.block}>
          <CtaBand
            title={t('ctaTitle')}
            text={t('ctaText')}
            contactLinks={contactLinks}
            location="about_cta"
            narrowActions
          />
        </div>
      ) : null}
    </>
  );
}

interface AboutSectionProps {
  readonly section: TextPart;
  readonly brandName: string;
  readonly textLang: string | undefined;
}

/** One `##` of the admin (USR-INFO01.6). */
function AboutSection({ section, brandName, textLang }: AboutSectionProps) {
  const titleId = useId();
  return (
    <section
      className={`${styles.block} ${styles.story}`}
      aria-labelledby={titleId}
      lang={textLang}
    >
      <h2 id={titleId} className={styles.title}>
        <MarkdownTitle spans={section.title} brand={brandName} />
      </h2>
      <div className="ld-prose">
        <Markdown blocks={section.blocks} brand={brandName} />
      </div>
    </section>
  );
}
