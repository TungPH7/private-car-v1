import { useId } from 'react';

import { useTranslations } from 'next-intl';

import { ArrowRightIcon, ChatIcon, PhoneIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { CopyId } from '~/features/contact/components/copy-id';
import { channelText } from '~/features/contact/model/channel-text';
import { ContactLink } from '~/features/site/components/contact-link';
import { type LeadLocation } from '~/lib/analytics/lead';
import { type ImageRef } from '~/lib/routes/route-schema';
import {
  chatAppNames,
  type ContactLink as ContactLinkModel,
  validChannelValue,
} from '~/lib/site-settings/contact-links';
import {
  type ContactChannel,
  type ContactChannelValues,
} from '~/lib/site-settings/site-settings-schema';

import styles from './contact-page.module.css';

/** The lead_location of the cards and of Copy ID ("Mã của GA4" of the plan of PCAR-152). */
const LOCATION: LeadLocation = 'contact_channels';

/** The QR code shows 120 to 160px wide; twice that keeps every module sharp enough to scan on a plain screen (AC24). */
const QR_SIZES = '320px';

export interface ChannelCardsProps {
  /** The H2 over the cards. */
  readonly title: string;
  /** The channels that show, in the order of the design; at least one. */
  readonly links: readonly ContactLinkModel[];
  /** The values of the configuration, which the cards show. */
  readonly channels: ContactChannelValues;
  readonly wechatQr: ImageRef | null;
}

/** The coloured dot of a channel. */
function ChannelDot({ channel }: { channel: ContactChannel }) {
  return (
    <span className={`ld-chat__dot ld-chat__dot--${channel}`}>
      {channel === 'phone' ? <PhoneIcon /> : <ChatIcon />}
    </span>
  );
}

/**
 * The cards of the channels (USR-INFO02.3–.5, `ld-channels` of info.css; AC10): each one a link with the name of the app
 * and the number or the ID in words, for a guest who types it by hand. WeChat opens no chat from a link, so its card
 * holds the QR code to scan, whole and on white, and the ID with "Copy ID"; with no code, the ID alone.
 */
export function ChannelCards({ title, links, channels, wechatQr }: ChannelCardsProps) {
  const t = useTranslations('Contact');
  const titleId = useId();

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.sectionTitle}>
        {title}
      </h2>
      <ul className="ld-channels">
        {links.map((link) => {
          const { channel } = link;
          const value = validChannelValue(channels, channel) ?? '';
          if (channel === 'wechat') {
            return (
              <li key={channel} className="ld-channels__wide">
                <div className="ld-channel ld-channel--wechat">
                  <ChannelDot channel={channel} />
                  {wechatQr === null ? null : (
                    <span className="ld-qr">
                      <MediaImage image={wechatQr} alt={t('qrAlt')} sizes={QR_SIZES} />
                    </span>
                  )}
                  <div className="ld-channel__text">
                    <p className="ld-channel__name">{chatAppNames.wechat}</p>
                    <p className="ld-channel__hint">
                      {t(wechatQr === null ? 'wechatHintNoQr' : 'wechatHint')}
                    </p>
                    <CopyId
                      id={value}
                      labels={{
                        copy: t('copy'),
                        copied: t('copied'),
                        copiedStatus: t('copiedStatus'),
                        copyFailed: t('copyFailed'),
                      }}
                      location={LOCATION}
                    />
                  </div>
                </div>
              </li>
            );
          }
          const isPhone = channel === 'phone';
          const EndIcon = isPhone ? PhoneIcon : ArrowRightIcon;
          return (
            <li key={channel}>
              <ContactLink link={link} location={LOCATION} className="ld-channel">
                <ChannelDot channel={channel} />
                <span className="ld-channel__text">
                  <span className="ld-channel__name">
                    {isPhone ? t('callUs') : chatAppNames[channel]}
                  </span>{' '}
                  <span className="ld-channel__id">{channelText(channel, value)}</span>
                </span>
                <EndIcon className="ld-channel__end" />
              </ContactLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
