import { useTranslations } from 'next-intl';

import { Breadcrumb } from '~/components/breadcrumb';
import { ExternalLinkIcon } from '~/components/icon';
import { ChannelCards } from '~/features/contact/components/channel-cards';
import { ContactDetails } from '~/features/contact/components/contact-details';
import { ContactMap } from '~/features/contact/components/contact-map';
import { googleMapsUrlOf } from '~/features/contact/model/google-maps';
import { CtaBand } from '~/features/routes/components/cta-band';
import { buildContactLinks, contactPageChannelOrder } from '~/lib/site-settings/contact-links';
import { type SiteSettings } from '~/lib/site-settings/site-settings-schema';

import styles from './contact-page.module.css';

export interface ContactPageProps {
  readonly settings: Pick<SiteSettings, 'contactChannels' | 'wechatQr' | 'contactInfo'>;
  /** The message written in advance in the language of the page (AC14); none with an older api. */
  readonly message: string | undefined;
}

/**
 * The Contact page (USR-INFO02 of Epic PCAR-152; AC10, AC11): the breadcrumb and the H1; a card for each channel that
 * shows; the address, the hours and the email; the map; then the call to action. What the admin has not given is not
 * there, with no empty space: no channel leaves neither the cards nor the call to action, and the map needs both the
 * address and the embed link. A server component; the links of the channels, Copy ID and the map are its client islands.
 */
export function ContactPage({ settings, message }: ContactPageProps) {
  const t = useTranslations('Contact');
  const tPages = useTranslations('InfoPages');
  const tSeo = useTranslations('Seo');
  const { contactChannels, wechatQr, contactInfo } = settings;
  const { address, mapEmbedUrl, replyHours, email } = contactInfo;

  const cards = buildContactLinks(contactChannels, { message, order: contactPageChannelOrder });
  const ctaLinks = buildContactLinks(contactChannels, { message });
  const hasPhone = cards.some((link) => link.channel === 'phone');
  const hasDetails = address !== null || replyHours !== null || email !== null;
  const hasColumns = cards.length > 0 && hasDetails;

  return (
    <>
      <div className={styles.head}>
        {/* USR-INFO02.1 */}
        <Breadcrumb
          label={tPages('breadcrumb')}
          parents={[{ name: tSeo('home'), href: '/' }]}
          current={tPages('name.contact')}
        />
        {/* USR-INFO02.2 */}
        <h1 className={styles.title}>{t('title')}</h1>
        <p className={styles.lead}>{t(hasPhone ? 'lead' : 'leadNoPhone')}</p>
      </div>
      <div className={hasColumns ? `${styles.blocks} ${styles.columns}` : styles.blocks}>
        {/* USR-INFO02.3–.5 */}
        {cards.length > 0 ? (
          <ChannelCards
            title={t(hasPhone ? 'apps' : 'appsNoPhone')}
            links={cards}
            channels={contactChannels}
            wechatQr={wechatQr}
          />
        ) : null}
        {hasDetails ? (
          <div className={styles.side}>
            {/* USR-INFO02.6 */}
            <ContactDetails address={address} replyHours={replyHours} email={email} />
            {/* USR-INFO02.7 */}
            {address !== null && mapEmbedUrl !== null ? (
              <div className={styles.map}>
                <ContactMap embedUrl={mapEmbedUrl} title={t('mapTitle')} showLabel={t('showMap')} />
                <a
                  className="ld-btn ld-btn--secondary"
                  href={googleMapsUrlOf(address)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLinkIcon />
                  {t('openMap')}
                </a>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {/* USR-INFO02.8: with no channel, no band and no space for it. */}
      {ctaLinks.length > 0 ? (
        <div className={styles.cta}>
          <CtaBand
            title={t('ctaTitle')}
            text={t('ctaText')}
            contactLinks={ctaLinks}
            location="contact_cta"
            narrowActions
          />
        </div>
      ) : null}
    </>
  );
}
