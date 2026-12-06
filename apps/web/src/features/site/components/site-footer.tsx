import { useTranslations } from 'next-intl';

import { ContactLink } from '~/features/site/components/contact-link';
import { Wordmark } from '~/features/site/components/wordmark';
import { buildCopyrightNotice } from '~/features/site/model/site';
import { type ContactLink as ContactLinkModel } from '~/lib/site-settings/contact-links';

import styles from './site-footer.module.css';

interface SiteFooterProps {
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** The channels with a well-formed value, in the order of the design (AC31). */
  contactLinks: readonly ContactLinkModel[];
  /** The year of the copyright line, from the layout. */
  year: number;
}

/**
 * The footer of the web (USR-HOME01): the brand block [14], the chat buttons [15] and the copyright line [19]. The
 * columns of links [16]–[18], the theme control [20] and the legal links [21] come with their own items. A server
 * component with no state: every value comes from the layout, which reads the site settings.
 */
export function SiteFooter({ brandName, contactLinks, year }: SiteFooterProps) {
  const t = useTranslations('Footer');

  return (
    <footer className={styles.footer}>
      {/* USR-HOME01.14: the brand block, the only column in this Epic. */}
      <div className={styles.inner}>
        <Wordmark brandName={brandName} />
        <p className={styles.description}>{t('description')}</p>
        {/* USR-HOME01.15: no list at all when no channel has a value, so there is never a dead link (AC31). */}
        {contactLinks.length > 0 ? (
          <ul className="ld-chat ld-chat--sm">
            {contactLinks.map((link) => (
              <li key={link.channel}>
                <ContactLink link={link} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {/* USR-HOME01.19: the copyright line. */}
      <div className={styles.bottom}>
        <p className={styles.copyright}>{buildCopyrightNotice(brandName, year)}</p>
      </div>
    </footer>
  );
}
